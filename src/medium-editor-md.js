"use strict";

/**
 * MeMarkdown
 * Creates a new instance of `MeMarkdown`.
 *
 * @name MeMarkdown
 * @function
 * @param {Object} options An object containing the following fields:
 *
 *  - `events` (Array): An array with the events when the markdown code will be generated (default: `["input", "change"]`).
 *  - `subscribeToMeEditableInput` (Boolean): If this is true we will respond to the medium editor's custom "editableInput" event
 *  - `callback` (Function): The callback function. If the second argument is a function, then it has greater priority.
 *  - `toTurndownOptions` (Object): Options to pass to the markdown converter code.
 *  - `ignoreBuiltinConverters` (Boolean): If `true`, the default converters passed to `toMarkdown` will be ignored.
 *  - `markdownToHtml` (Function): A function converting Markdown into HTML (e.g. `marked`). It is needed by the `markdown` option and by the `setMarkdown` method.
 *  - `markdown` (String): Initial Markdown content. If provided, it is converted into HTML (using `markdownToHtml`) and set in the editor on init.
 *
 * The instance exposes the following methods:
 *
 *  - `setMarkdown(markdown)`: Converts the Markdown into HTML (using `markdownToHtml`) and sets it in the editor.
 *  - `update()`: Generates the markdown code and calls the callback (useful after changing the editor content programmatically).
 *  - `destroy()`: Removes the event listeners (called by medium-editor when the editor is destroyed).
 *
 * @param {Function} callback The callback function that is called with the markdown code (first argument).
 */

var toMarkdown = require('turndown');

module.exports = function (options, callback) {

    if (typeof options === "function") {
        callback = options;
        options = {};
    }

    // Defaults
    options = Object(options);
    options.events = options.events || ["input", "change"];
    callback = callback || options.callback || function () {};

    var toTurndownOptions = options.toTurndownOptions = Object(options.toTurndownOptions);
    toTurndownOptions.converters = toTurndownOptions.converters || [];
    toTurndownOptions.customRules = toTurndownOptions.customRules || [];

    var builtinRules = [];

    if (!options.ignoreBuiltinConverters) {
        toTurndownOptions.converters.push({
            filter: function filter(node) {
                return node.nodeName === "DIV" && !node.attributes.length;
            },
            replacement: function replacement(content) {
                return content;
            }
        });

        // Code blocks created by the medium-editor `pre` button (<pre> without <code>)
        builtinRules.push({
            key: "mePreBlock",
            filter: function (node) {
                return node.nodeName === "PRE" && !(node.firstChild && node.firstChild.nodeName === "CODE");
            },
            replacement: function (content, node, opts) {
                var $clone = node.cloneNode(true);
                var $brs = $clone.querySelectorAll("br");
                for (var i = 0; i < $brs.length; ++i) {
                    $brs[i].parentNode.replaceChild($clone.ownerDocument.createTextNode("\n"), $brs[i]);
                }
                var code = $clone.textContent.replace(/\n$/, "");
                if (opts.codeBlockStyle === "fenced") {
                    var fenceChar = opts.fence.charAt(0);
                    var fenceSize = 3;
                    var fenceInCode = new RegExp("^" + (fenceChar === "`" ? "`" : "~") + "{3,}", "gm");
                    var match;
                    while ((match = fenceInCode.exec(code))) {
                        fenceSize = Math.max(fenceSize, match[0].length + 1);
                    }
                    var fence = new Array(fenceSize + 1).join(fenceChar);
                    return "\n\n" + fence + "\n" + code + "\n" + fence + "\n\n";
                }
                return "\n\n    " + code.replace(/\n/g, "\n    ") + "\n\n";
            }
        });

        // Tables
        builtinRules.push({
            key: "meTableCell",
            filter: ["th", "td"],
            replacement: function (content, node) {
                var prefix = node.previousElementSibling ? " " : "| ";
                return prefix + content.trim().replace(/\s*\n+\s*/g, " ").replace(/\|/g, "\\|") + " |";
            }
        });
        builtinRules.push({
            key: "meTableRow",
            filter: "tr",
            replacement: function (content, node) {
                var $table = node.parentNode;
                while ($table && $table.nodeName !== "TABLE") {
                    $table = $table.parentNode;
                }
                var row = "\n" + content;
                if ($table && $table.getElementsByTagName("tr")[0] === node) {
                    var dividers = [];
                    for (var i = 0; i < node.children.length; ++i) {
                        dividers.push("---");
                    }
                    row += "\n| " + dividers.join(" | ") + " |";
                }
                return row;
            }
        });
        builtinRules.push({
            key: "meTableSection",
            filter: ["thead", "tbody", "tfoot"],
            replacement: function (content) {
                return content;
            }
        });
        builtinRules.push({
            key: "meTable",
            filter: "table",
            replacement: function (content) {
                return "\n\n" + content.replace(/\n+/g, "\n").trim() + "\n\n";
            }
        });
    }

    function normalizeList($elm) {
        var $children = $elm.children;
        for (var i = 0; i < $children.length; ++i) {
            var $cChild = $children[i];
            var $br = $cChild.querySelector("br");
            $br && $br.remove();
            !$cChild.innerHTML.trim() && $cChild.remove();
            var $prevChild = $children[i - 1];
            if (/^UL|OL$/.test($cChild.tagName)) {
                try {
                    $prevChild.appendChild($cChild);
                } catch (e) {
                    console.warn(e);
                }
                normalizeList($cChild);
            }
        }
    }

    // String.prototype.trimRight is non-standard, this should have the same effect
    var rightWhitespace = /[\x09\x0A\x0B\x0C\x0D\x20\xA0\u1680\u180E\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200A\u202F\u205F\u3000\u2028\u2029\uFEFF]*$/;

    // Removes the trailing whitespace, keeping the hard line breaks (`br`)
    function trimLines(markdown, br) {
        var lines = markdown.split("\n");
        return lines.map(function (line, i) {
            var trimmed = line.replace(rightWhitespace, '');
            var next = lines[i + 1];
            if (br && trimmed && trimmed !== line &&
                line.slice(-br.length) === br &&
                next !== undefined && next.replace(rightWhitespace, '')) {
                return trimmed + br;
            }
            return trimmed;
        }).join("\n").replace(rightWhitespace, '');
    }

    // Called by medium-editor during init
    this.init = function () {

        // If this instance of medium-editor doesn't have any elements, there's nothing for us to do
        if (!this.base.elements || !this.base.elements.length) {
            return;
        }

        // Element(s) that this instance of medium-editor is attached to is/are stored in .elements
        this.element = this.base.elements[0];

        var handler = this.update = function () {
            var $clone = this.element.cloneNode(true);
            var $lists = $clone.querySelectorAll("ul, ol");
            for (var i = 0; i < $lists.length; ++i) {
                normalizeList($lists[i]);
            }

            var turndownService = new TurndownService(options.toTurndownOptions);

            // Rules added later have priority, so the custom rules are added last
            builtinRules.concat(toTurndownOptions.customRules).forEach(function (customRule) {
                turndownService.addRule(customRule.key, {
                    filter: customRule.filter,
                    replacement: customRule.replacement
                });
            });

            callback(trimLines(turndownService.turndown($clone.innerHTML), turndownService.options.br));
        }.bind(this);

        this._events = [];
        if (options.subscribeToMeEditableInput) {
            this.base.subscribe('editableInput', handler);
        } else {
            options.events.forEach(function (c) {
                this.element.addEventListener(c, handler);
                this._events.push(c);
            }.bind(this));
        }

        if (typeof options.markdown === "string") {
            this.setMarkdown(options.markdown);
        } else {
            handler();
        }
    };

    // Converts the Markdown into HTML and sets it in the editor
    this.setMarkdown = function (markdown) {
        if (typeof options.markdownToHtml !== "function") {
            throw new Error("The markdownToHtml option is required to set Markdown content.");
        }
        var html = options.markdownToHtml(String(markdown));
        if (typeof this.base.setContent === "function") {
            this.base.setContent(html, 0);
        } else {
            this.element.innerHTML = html;
        }
        this.update();
    };

    // Called by medium-editor when the editor is destroyed
    this.destroy = function () {
        if (!this.element || !this.update) {
            return;
        }
        if (options.subscribeToMeEditableInput) {
            this.base.unsubscribe('editableInput', this.update);
        }
        (this._events || []).forEach(function (c) {
            this.element.removeEventListener(c, this.update);
        }.bind(this));
        this._events = [];
    };
};
