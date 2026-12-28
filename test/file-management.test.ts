import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";
import { File, Folder, Parser, ServerFile, ServerFolder } from "../src/index.ts";

function createFolder(t: TestContext, files: Record<string, string> = {}) {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "file-management-")).replaceAll(path.sep, "/");
    t.after(() => fs.rmSync(root, { recursive: true, force: true }));
    for (const [name, content] of Object.entries(files)) {
        fs.mkdirSync(path.dirname(`${root}/${name}`), { recursive: true });
        fs.writeFileSync(`${root}/${name}`, content);
    }
    return { root, folder: new ServerFolder({ folderPath: root }) };
}

test("splits the path of a file", () => {
    const cases: [ConstructorParameters<typeof File>[0], string, string, string | undefined, string][] = [
        [{ filePath: "/a/b.test.js" }, "/a", "b.test", "js", "/a/b.test.js"],
        [{ filePath: "/a/LICENCE" }, "/a", "LICENCE", undefined, "/a/LICENCE"],
        [{ filePath: "/a.b/.env" }, "/a.b", "", "env", "/a.b/.env"],
        [{ filePath: "/.env" }, "", "", "env", "/.env"],
        [{ filePath: "notes.md" }, ".", "notes", "md", "./notes.md"],
        [{ folderPath: "/a/", name: "b.js" }, "/a/", "b", "js", "/a/b.js"],
        [{ folderPath: "/a", name: "b.min", extension: "js" }, "/a", "b.min", "js", "/a/b.min.js"]
    ];
    for (const [props, folderPath, name, extension, fullPath] of cases) {
        const file = new File(props);
        assert.deepEqual([file.folderPath, file.name, file.extension, file.getFullPath()], [folderPath, name, extension, fullPath]);
    }
});

test("splits the path of a folder", () => {
    for (const props of [{ folderPath: "/a/b" }, { parentFolderPath: "/a", name: "b" }, { parentFolderPath: "/a/b" }, { folderPath: "/a/b/" }]) {
        assert.equal(new Folder(props).getFullPath(), "/a/b");
    }
    assert.equal(new Folder({ folderPath: "/" }).getFullPath(), "/");
});

test("reads and writes a file", (t) => {
    const { root } = createFolder(t);
    const file = new ServerFile({ filePath: `${root}/new/folder/a.txt`, content: "héé" });
    assert.equal(file.exists(), false);
    assert.throws(() => file.getText(), { code: "ENOENT" });

    file.setContent("héé").save();
    assert.equal(file.exists(), true);
    assert.equal(file.size_in_bytes, 5);
    assert.ok(file.lastModifiedDate instanceof Date);
    assert.equal(file.getText(), "héé");
    assert.ok(Buffer.isBuffer(file.getContent()));

    file.searchAndReplace(/é/g, "e").save();
    assert.equal(fs.readFileSync(file.getFullPath(), "utf8"), "hee");
    file.delete();
    assert.equal(file.exists(), false);
    // Undo
    assert.equal(file.create().getText(), "hee");
});

test("moves files, with their extension", (t) => {
    const { root } = createFolder(t, { "a.txt": "a" });
    const file = new ServerFile({ filePath: `${root}/a.txt` });

    file.rename("b.min.md");
    assert.equal(file.getFullPath(), `${root}/b.min.md`);
    assert.equal(file.getText(), "a");

    file.moveTo("./sub");
    assert.equal(file.getFullPath(), `${root}/sub/b.min.md`);
    assert.equal(file.parentFolder.getFullPath(), `${root}/sub`);
    assert.equal(file.getText(), "a");

    assert.equal(file.copyTo("../copy").getFullPath(), `${root}/copy/b.min.md`);
    assert.equal(file.saveAs("../c.txt").getText(), "a");
    assert.equal(file.getRelativePath(root), "sub/b.min.md");
    assert.equal(file.getRelativePath(new Folder({ folderPath: `${root}/copy` })), "../sub/b.min.md");
    assert.deepEqual(new ServerFolder({ folderPath: root }).getAllFiles(), ["c.txt", "copy/b.min.md", "sub/b.min.md"]);
});

test("lists the files", (t) => {
    const { root, folder } = createFolder(t, { "a.md": "x", "b.js": "y", "sub/c.md": "xy", "sub/deep/d.md": "z" });
    assert.deepEqual(folder.getSubFolders(), ["sub"]);
    assert.deepEqual(folder.getFiles(), ["a.md", "b.js"]);
    assert.deepEqual(folder.getAllFiles(), ["a.md", "b.js", "sub/c.md", "sub/deep/d.md"]);
    // A string, as the documentation of EditIDE does
    assert.deepEqual(folder.getAllFiles({ regex: ".md" }), ["a.md", "sub/c.md", "sub/deep/d.md"]);
    assert.deepEqual(folder.getAllFiles({ regex: /^c/, addDirectoryPath: true }), [`${root}/sub/c.md`]);

    const files = folder.getAllFiles({ asObjectType: "server" });
    assert.ok(files.every((file) => file instanceof ServerFile));
    assert.deepEqual(files.map((file) => file.getRelativePath(folder)), folder.getAllFiles());
    assert.ok(!(folder.getFiles({ asObjectType: true })[0] instanceof ServerFile));

    assert.equal(folder.getFileWithContent(/y/)?.getFileName(), "b.js");
    assert.equal(folder.getFileWithContent(/none/), undefined);
    assert.equal(folder.getAllFilesWithContent(/y/).length, 2);
    assert.throws(() => new ServerFolder({ folderPath: `${root}/none` }).getFiles(), /do not exist/);
});

test("never leaves the folder", (t) => {
    const { root } = createFolder(t, { "site/a.txt": "a", "site/..b/c.txt": "c", "site-secret/x.txt": "x", "secret.txt": "x" });
    const site = new ServerFolder({ folderPath: `${root}/site` });
    assert.equal(site.findFile("a.txt")?.getText(), "a");
    assert.equal(site.findFile("..b/../a.txt")?.getText(), "a");
    assert.equal(site.findFile("..b/c.txt")?.getText(), "c");
    assert.equal(site.findFile("none.txt"), null);
    assert.equal(site.findFile("..b"), null, "a folder is not a file");
    for (const outside of ["../secret.txt", "../site-secret/x.txt", `${root}/secret.txt`, "..", ".", "", "a.txt\0"]) {
        assert.equal(site.findFile(outside), null, outside);
        assert.throws(() => site.getFile(outside), RangeError, outside);
        assert.throws(() => site.getFolder(outside), RangeError, outside);
    }
    assert.equal(site.getFile("new/b.txt").exists(), false);
    assert.equal(site.getFolder("new").create().exists(), true);
});

test("folders: create, move, copy, delete, statistics", async (t) => {
    const { root, folder } = createFolder(t, { "a/x.txt": "123", "a/sub/y.txt": "45", "b/z.txt": "" });
    fs.utimesSync(`${root}/a/x.txt`, 1000, 1000);
    fs.utimesSync(`${root}/a/sub/y.txt`, 2000, 2000);
    fs.mkdirSync(`${root}/a/empty`);
    const a = folder.getFolder("a");
    assert.deepEqual(await a.getStats(), {
        size_in_bytes: 5, oldest_modification_date: new Date(1000_000), last_modification_date: new Date(2000_000)
    });

    assert.equal(a.rename("c").getFullPath(), `${root}/c`);
    assert.equal(a.moveTo("new/d").getFullPath(), `${root}/new/d`);
    assert.equal(a.exists(), true);
    assert.deepEqual(a.copyTo("e").getAllFiles(), ["x.txt", "sub/y.txt"]);
    assert.deepEqual(a.emptyContent().getAllFiles(), []);
    assert.deepEqual(await a.getStats(), { size_in_bytes: 0, oldest_modification_date: null, last_modification_date: null });
    assert.equal(a.delete().exists(), false);
    assert.equal(a.save(), a);
});

test("parses a block", () => {
    assert.deepEqual(new Parser({ lines: "if (a) {\n  b\n}\nc" }).parseContext(), ["  b"]);
    assert.equal(new Parser({ lines: [] }).currentLine, undefined);
});
