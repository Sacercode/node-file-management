"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ServerFolder = exports.ServerFile = void 0;
const node_fs_1 = __importDefault(require("node:fs"));
const node_path_1 = __importDefault(require("node:path"));
const Folder_class_ts_1 = __importDefault(require("./folder/Folder.class.js"));
const File_class_ts_1 = __importDefault(require("./file/File.class.js"));
/** Files bigger than this one are read as streams. */
const MAX_BUFFER_SIZE = 2 ** 31; // 2GB
function filterNames(names, regex) {
    return regex ? names.filter(name => name.match(regex)) : names;
}
/** `null` stands for an empty folder, which has no date. */
function pickDate(a, b, isBetter) {
    if (!a || !b)
        return a ?? b;
    return isBetter(a, b) ? a : b;
}
const toSlashes = (filePath) => filePath.replaceAll(node_path_1.default.sep, "/");
class ServerFolder extends Folder_class_ts_1.default {
    constructor({ parentFolderPath, folderPath, name }) {
        const props = {
            parentFolderPath,
            folderPath,
            name
        };
        super(props);
    }
    /**
     * Childrens are the sub directories, and / or files depending on the following parameters :
     * @param {boolean} directories
     * @param {boolean} files
     * @param {boolean} symbolicLinksAndOthers if all parameters are `true`, this will display all existant direct files whatever [type](https://nodejs.org/api/fs.html#class-fsstats) it is.
     * @returns {Array<string>} An array with the name of all the directories and / or files inside the directory
     */
    getChildren(directories, files, symbolicLinksAndOthers = false) {
        if (!this.exists()) {
            const errorMessage = `Folder ${this.getFullPath()} do not exist`;
            throw new Error(errorMessage);
        }
        // We get the content of the directory using it's path.
        return node_fs_1.default.readdirSync(this.getFullPath(), { withFileTypes: true }).filter(child => ((directories && files && symbolicLinksAndOthers)
            || (directories && child.isDirectory())
            || (files && child.isFile()))).map(child => child.name);
    }
    /**
     * @returns {Array<string>} A name list of all directories which are direct children of the current one (`this instanceof ServerFolder` haha).
     */
    getSubFolders() {
        return this.getChildren(true, false);
    }
    getAllFiles(options = {}) {
        const { regex, asObjectType, addDirectoryPath } = options;
        const paths = [
            ...filterNames(this.getChildren(false, true), regex),
            ...this.getSubFolders().flatMap(directory => this.getFolder(directory).getAllFiles({ regex }).map(filePath => directory + "/" + filePath))
        ];
        if (asObjectType) {
            return this.toObjects(paths, asObjectType);
        }
        return addDirectoryPath ? paths.map(filePath => this.getPathOf(filePath)) : paths;
    }
    getFiles({ regex, asObjectType } = {}) {
        const names = filterNames(this.getChildren(false, true), regex);
        return asObjectType ? this.toObjects(names, asObjectType) : names;
    }
    getPathOf(relativePath) {
        return this.getFullPath().replace(/\/$/, "") + "/" + relativePath;
    }
    toObjects(paths, asObjectType) {
        const FileClass = asObjectType === "server" ? ServerFile : File_class_ts_1.default;
        return paths.map(filePath => new FileClass({ filePath: this.getPathOf(filePath) }));
    }
    /**
     * @param {RegExp} regex pattern to search in the folder's files content
     * @returns {ServerFile | undefined} The first file which content's match the regex
     */
    getFileWithContent(regex) {
        return this.getAllFiles({ asObjectType: "server" }).find(file => file.getText().match(regex));
    }
    /**
     * @param {RegExp} regex pattern to search in the folder's files content
     * @returns {Array<ServerFile>} All files which match regex pattern content
     */
    getAllFilesWithContent(regex = false) {
        const files = this.getAllFiles({ asObjectType: "server" });
        return regex ? files.filter(file => file.getText().match(regex)) : files;
    }
    /** @returns {boolean} */
    exists() {
        return node_fs_1.default.lstatSync(this.getFullPath(), { throwIfNoEntry: false })?.isDirectory() ?? false;
    }
    /**
     * Resolves a path relative to this folder. It may come from a user: it cannot leave the folder.
     * @returns {string | null} The absolute path, `null` if it would be outside of the folder.
     */
    resolveInside(relativePath) {
        const root = node_path_1.default.resolve(this.getFullPath());
        const target = node_path_1.default.resolve(root, relativePath);
        const relative = node_path_1.default.relative(root, target);
        const isInside = relative !== "" && relative !== ".." && !relative.startsWith(".." + node_path_1.default.sep) && !node_path_1.default.isAbsolute(relative);
        return isInside && !relativePath.includes("\0") ? target : null;
    }
    /**
     * A file of this folder, whether it exists or not.
     * @param {string} relativePath such as `images/logo.png`
     * @throws {RangeError} if the path leaves the folder
     */
    getFile(relativePath) {
        const filePath = this.resolveInside(relativePath);
        if (!filePath) {
            throw new RangeError(`${relativePath} is not inside ${this.getFullPath()}`);
        }
        return new ServerFile({ filePath });
    }
    /**
     * A file of this folder. Safe with a path given by a user.
     * @param {string} relativePath such as `images/logo.png`
     * @returns {ServerFile | null} `null` if there is no such file, or if the path leaves the folder
     */
    findFile(relativePath) {
        const filePath = this.resolveInside(relativePath);
        const isFile = filePath !== null && node_fs_1.default.statSync(filePath, { throwIfNoEntry: false })?.isFile();
        return isFile ? new ServerFile({ filePath }) : null;
    }
    /**
     * A folder of this folder, whether it exists or not.
     * @throws {RangeError} if the path leaves the folder
     */
    getFolder(relativePath) {
        const folderPath = this.resolveInside(relativePath);
        if (!folderPath) {
            throw new RangeError(`${relativePath} is not inside ${this.getFullPath()}`);
        }
        return new ServerFolder({ folderPath });
    }
    /**
     * Cumulated size and dates of all the files of the folder.
     * Symbolic links are not followed: their own size and dates are used.
     */
    async getStats(folderPath = this.getFullPath()) {
        const children = await node_fs_1.default.promises.readdir(folderPath);
        const stats = await Promise.all(children.map(async (child) => {
            const childPath = node_path_1.default.join(folderPath, child);
            const childStats = await node_fs_1.default.promises.lstat(childPath);
            return childStats.isDirectory() ?
                this.getStats(childPath)
                : {
                    size_in_bytes: childStats.size,
                    oldest_modification_date: childStats.mtime,
                    last_modification_date: childStats.mtime
                };
        }));
        return stats.reduce((total, { size_in_bytes, oldest_modification_date: oldest, last_modification_date: last }) => ({
            size_in_bytes: total.size_in_bytes + size_in_bytes,
            oldest_modification_date: pickDate(total.oldest_modification_date, oldest, (a, b) => a < b),
            last_modification_date: pickDate(total.last_modification_date, last, (a, b) => a > b)
        }), { size_in_bytes: 0, oldest_modification_date: null, last_modification_date: null });
    }
    /**
     * Create the folder if it does not exists already and returns it.
     * @returns {ServerFolder} this, allowing method chaining as `.create().copyTo("../otherFolder")` using [fluent interface](https://en.wikipedia.org/wiki/Fluent_interface)
     */
    create() {
        node_fs_1.default.mkdirSync(this.getFullPath(), { recursive: true });
        return this;
    }
    /**
     * Create the folder if it does not exists already and returns it.
     * @returns {ServerFolder} this, allowing method chaining as `.create().copyTo("../otherFolder")` using [fluent interface](https://en.wikipedia.org/wiki/Fluent_interface)
    */
    save() {
        return this.create();
    }
    /**
     * If file exists, rename it on disk.
     * @param {string} newName
     * @returns {ServerFolder} this
     */
    rename(newName) {
        if (this.exists()) {
            node_fs_1.default.renameSync(this.getFullPath(), this.parentFolderPath + "/" + newName);
        }
        else {
            console.error(`Cannot rename folder on disk, you may use the create method first, because this does not exists yet : \n%o\n`, this);
        }
        this.name = newName;
        return this;
    }
    /** Content data is still present when we delete file on disk, it allows `CTRL + Z` */
    delete() {
        if (this.exists()) {
            node_fs_1.default.rmSync(this.getFullPath(), { recursive: true, force: true });
        }
        else {
            console.error("Folder does not exists :( - " + this.getFullPath());
        }
        return this;
    }
    /** Delete all subfiles and subfolders */
    emptyContent() {
        return this.delete().create();
    }
    /**
     * Move the folder and it's content to the target path
     * @param {string} targetPath where do we want to move it ?
     * @returns {ServerFolder} this
     */
    moveTo(targetPath) {
        targetPath = node_path_1.default.resolve(this.parentFolderPath, targetPath);
        if (new ServerFolder({ folderPath: targetPath }).exists()) {
            // Nothing moved: this object still describes the original folder
            console.error("Target destination already exists !");
            return this;
        }
        if (this.exists()) {
            node_fs_1.default.mkdirSync(node_path_1.default.dirname(targetPath), { recursive: true });
            node_fs_1.default.renameSync(this.getFullPath(), targetPath);
        }
        this.name = node_path_1.default.basename(targetPath);
        this.parentFolderPath = toSlashes(node_path_1.default.dirname(targetPath));
        return this;
    }
    /**
     * Copy the folder and it's content to the target path
     * @param {string} targetPath where do we want to copy it ?
     * @returns {ServerFolder} the new folder object
     */
    copyTo(targetPath) {
        const newPath = node_path_1.default.resolve(this.parentFolderPath, targetPath);
        node_fs_1.default.cpSync(this.getFullPath(), newPath, {
            recursive: true,
            force: true
        });
        return new ServerFolder({
            folderPath: newPath
        });
    }
}
exports.ServerFolder = ServerFolder;
class ServerFile extends File_class_ts_1.default {
    parentFolder;
    /** Empty if the file does not exist. */
    stats = {};
    size_in_bytes = 0;
    lastModifiedDate = null;
    creationDate = null;
    constructor({ folderPath, name, extension = "", filePath, content = "", onChange, onChangeParams }) {
        const props = {
            folderPath,
            name,
            extension,
            filePath,
            content,
        };
        super(props);
        this.parentFolder = new Folder_class_ts_1.default({
            folderPath: this.folderPath
        });
        if (this.exists()) {
            this.getStats();
        }
        if (onChange && typeof onChange === "function") {
            onChange(this, onChangeParams);
        }
    }
    /** @returns {boolean} */
    exists() {
        return node_fs_1.default.existsSync(this.getFullPath());
    }
    /**
     * Loads the content of the file on disk.
     * @returns {ServerFile} this
     */
    read() {
        if (this.exists()) {
            if (this.getStats().size < MAX_BUFFER_SIZE) {
                this.setContent(node_fs_1.default.readFileSync(this.getFullPath()));
            }
            else {
                this.setContent(node_fs_1.default.createReadStream(this.getFullPath()));
            }
        }
        else {
            console.error("The " + this.extension +
                " file named " + this.name + " has not been found at path " + this.getFullPath());
        }
        return this;
    }
    /**
     * @returns {Buffer|fs.ReadStream} The file content as a Buffer or a ReadStream if the file is too big.
     */
    getContent() {
        return this.read().content;
    }
    /**
     * @returns {string} The content of a text file, as it is on disk.
     * @throws if there is no such file
     */
    getText() {
        const text = node_fs_1.default.readFileSync(this.getFullPath(), "utf8");
        this.setContent(text);
        return text;
    }
    /** @returns {string} Path relative to a folder, always with `/` as separator: `images/logo.png` */
    getRelativePath(from) {
        const folderPath = typeof from === "string" ? from : from.getFullPath();
        return toSlashes(node_path_1.default.relative(folderPath, this.getFullPath()));
    }
    /**
     * Write file on disk using the object data.
     * @returns {ServerFile} this
     */
    create() {
        return this.save();
    }
    /**
     * Write file on disk using the object data.
     * @returns {ServerFile} this
     */
    save() {
        const { content } = this;
        if (content instanceof node_fs_1.default.ReadStream) {
            throw new Error(`${this.getFullPath()} is too big to be saved from its content, use copyTo or moveTo instead`);
        }
        new ServerFolder({ folderPath: this.folderPath }).create();
        node_fs_1.default.writeFileSync(this.getFullPath(), content ?? "");
        this.getStats();
        return this;
    }
    /**
     * @param {string} newName with its extension
     * @returns {ServerFile} the renamed file
     */
    rename(newName) {
        if (this.exists()) {
            node_fs_1.default.renameSync(this.getFullPath(), this.folderPath + "/" + newName);
        }
        else {
            console.error(`Cannot rename file on disk, you may use the create method first, because this does not exists yet : \n%o\n`, this);
        }
        this.setFileName(newName);
        return this;
    }
    /**
     * @returns {ServerFile} the file "cache" that has been deleted on disk.
     */
    delete() {
        if (this.exists()) {
            node_fs_1.default.unlinkSync(this.getFullPath());
            this.stats = {};
            this.size_in_bytes = 0;
            this.lastModifiedDate = null;
            this.creationDate = null;
        }
        else {
            console.error(`Cannot delete file, you may use the create method first, because this does not exists yet : \n%o\n`, this);
        }
        return this;
    }
    /**
     * @returns {fs.Stats}
     */
    getStats() {
        const stats = node_fs_1.default.statSync(this.getFullPath());
        this.stats = stats;
        this.size_in_bytes = stats.size;
        this.lastModifiedDate = stats.mtime;
        this.creationDate = stats.birthtime;
        return stats;
    }
    /**
     * @param {string} relativeFolderPath
     * @returns {ServerFile} this moved file.
     */
    moveTo(relativeFolderPath) {
        const newFolderPath = node_path_1.default.resolve(this.folderPath, relativeFolderPath);
        new ServerFolder({ folderPath: newFolderPath }).create();
        node_fs_1.default.renameSync(this.getFullPath(), node_path_1.default.join(newFolderPath, this.getFileName()));
        this.folderPath = toSlashes(newFolderPath);
        this.parentFolder = new Folder_class_ts_1.default({ folderPath: this.folderPath });
        return this;
    }
    /**
     * @param {string} relativeFolderPath
     * @returns {ServerFile} the copied file.
     */
    copyTo(relativeFolderPath) {
        const newPath = node_path_1.default.join(node_path_1.default.resolve(this.folderPath, relativeFolderPath), this.getFileName());
        node_fs_1.default.cpSync(this.getFullPath(), newPath, {
            recursive: true,
            force: true
        });
        return new ServerFile({
            filePath: newPath
        });
    }
    /**
     * Replaces all the matches in the content. Use `save` to write it on disk.
     * @param {RegExp|string} regex a regex needs the `g` flag
     * @returns {ServerFile} this
     */
    searchAndReplace(regex, replaceValue) {
        const isLoaded = Buffer.isBuffer(this.content) || (typeof this.content === "string" && this.content !== "");
        const text = isLoaded ? String(this.content) : this.getText();
        return this.setContent(text.replaceAll(regex, replaceValue));
    }
    /**
     * @param {string} targetPath
     * @returns {ServerFile} the saved file.
     */
    saveAs(targetPath) {
        const filePath = node_path_1.default.resolve(this.folderPath, targetPath);
        return new ServerFile({ filePath, content: this.content }).create();
    }
}
exports.ServerFile = ServerFile;
