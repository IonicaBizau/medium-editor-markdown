## Documentation

You can see below the API reference of this module.

### `MeMarkdown(options, callback)` <sup><small><kbd>function</kbd></small></sup>

Creates a new instance of `MeMarkdown`.

#### Params
- **Object** `options`: An object containing the following fields:

 - `events` (Array): An array with the events when the markdown code will be generated (default: `["input", "change"]`).
 - `subscribeToMeEditableInput` (Boolean): If this is true we will respond to the medium editor's custom "editableInput" event
 - `callback` (Function): The callback function. If the second argument is a function, then it has greater priority.
 - `toTurndownOptions` (Object): Options to pass to the markdown converter code.
 - `ignoreBuiltinConverters` (Boolean): If `true`, the default converters passed to `toMarkdown` will be ignored.
 - `markdownToHtml` (Function): A function converting Markdown into HTML (e.g. `marked`). It is needed by the `markdown` option and by the `setMarkdown` method.
 - `markdown` (String): Initial Markdown content. If provided, it is converted into HTML (using `markdownToHtml`) and set in the editor on init.

The instance exposes the following methods:

 - `setMarkdown(markdown)`: Converts the Markdown into HTML (using `markdownToHtml`) and sets it in the editor.
 - `update()`: Generates the markdown code and calls the callback (useful after changing the editor content programmatically).
 - `destroy()`: Removes the event listeners (called by medium-editor when the editor is destroyed).
- **Function** `callback`: The callback function that is called with the markdown code (first argument).

