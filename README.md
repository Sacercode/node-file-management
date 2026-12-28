# node-file-management
Set of JS objects to manage files using Node JS

## Installation
```sh
npm install @sacercode/file-management
```

## Example usage

Watch the [example-usage](./example-usage.mjs) script.

You can execute it using `npm run example`

Otherwise, simply import it like so :
```js
import { ServerFile, ServerFolder } from "@sacercode/file-management";
// or, in a CommonJS script :
const { ServerFile, ServerFolder } = require("@sacercode/file-management");
```

You can instanciate a file object using it's exact path with `filePath`
```js
import rootPath from "./rootPath.mjs"; // Returns this project root folder's path
new ServerFile({
    filePath: rootPath + "LICENCE",
});
```

or with serapate fields :
```js
const readmeFile = new ServerFile({
    folderPath: rootPath,
    name: "README",
    extension: "md"
});
```

### Text files

```js
const file = new ServerFile({ filePath: "/project/notes.md" });
file.getText(); // as a string, where `getContent()` returns a Buffer
file.searchAndReplace(/foo/g, "bar").save();
file.getRelativePath("/project"); // "notes.md"
```

### Files of a folder

```js
const folder = new ServerFolder({ folderPath: "/project" });
folder.getAllFiles({ regex: /\.md$/ }); // ["notes.md", "docs/install.md"]
folder.getAllFiles({ regex: /\.md$/, asObjectType: "server" }); // the same, as ServerFile objects

folder.getFile("docs/new.md").setContent("# New").save();
// `null` if it does not exist, or if the path leaves the folder: safe with a path received from a user
folder.findFile(request.params.path);
```

Then just add a dot to the file object and `Ctrl + Space` to autocomplete to see properties and methods.

## Development

The sources are in TypeScript. `npm test` runs the tests, `npm run build` creates the ESM (`dist`) and CommonJS (`lib`) versions, `npm run release` publishes them.

## Changes

### 1.1.0

- Written in TypeScript, with its types.
- `import` works: 1.0.19 pointed to a file missing from the package.
- New: `getText`, `getRelativePath` and `getFileName` for files, `getFile`, `findFile` and `getFolder` for folders.
- `moveTo` keeps the extension of the file, `rename` updates it.
- `searchAndReplace` changes the content.
- `addDirectoryPath` returns valid absolute paths, for the direct children too.
- The oldest date of `getStats` is right with subfolders.
- A file at the root of the disk (`/.env`) no longer throws, and a name alone (`notes.md`) is relative to the current folder.
- `getFileWithContent` returns `undefined`, not `[]`, when nothing matches. `getAllFilesWithContent` always returns a list.

## Notes

It may be imperfect, but it does already helps me winning a lot of time.