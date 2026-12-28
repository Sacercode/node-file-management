import fs from "node:fs";
import path from "node:path";

import Folder, { type FolderProps } from "./folder/Folder.class.ts";
import File, { type FileContent, type FileProps } from "./file/File.class.ts";

export interface GetFilesOptions {
    /** Used to filter by file name. */
    regex?: RegExp | string | false;
    /** `"server"` for `ServerFile` objects, `"client"` or `true` for `File` ones, paths otherwise. */
    asObjectType?: "server" | "client" | boolean;
}

export interface FolderStats {
    size_in_bytes: number;
    /** `null` if the folder is empty. */
    oldest_modification_date: Date | null;
    last_modification_date: Date | null;
}

export interface ServerFileProps extends FileProps {
    onChange?: (file: ServerFile, params?: unknown) => void;
}

/** Files bigger than this one are read as streams. */
const MAX_BUFFER_SIZE = 2 ** 31; // 2GB

function filterNames(names: string[], regex?: RegExp | string | false): string[] {
    return regex ? names.filter(name => name.match(regex)) : names;
}

/** `null` stands for an empty folder, which has no date. */
function pickDate(a: Date | null, b: Date | null, isBetter: (a: Date, b: Date) => boolean): Date | null {
    if (!a || !b) return a ?? b;
    return isBetter(a, b) ? a : b;
}

const toSlashes = (filePath: string) => filePath.replaceAll(path.sep, "/");

class ServerFolder extends Folder {
    constructor({
        parentFolderPath,
        folderPath,
        name
    }: Pick<FolderProps, "parentFolderPath" | "folderPath" | "name">) {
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
    getChildren(directories: boolean, files: boolean, symbolicLinksAndOthers = false): string[] {
        if (!this.exists()) {
            const errorMessage = `Folder ${this.getFullPath()} do not exist`;
            throw new Error(errorMessage);
        }
        
        // We get the content of the directory using it's path.
        return fs.readdirSync(this.getFullPath(), { withFileTypes: true }).filter(
            child => (
                (directories && files && symbolicLinksAndOthers)
                || (directories && child.isDirectory())
                || (files && child.isFile())
            )
        ).map(child => child.name);
    }

    /**
     * @returns {Array<string>} A name list of all directories which are direct children of the current one (`this instanceof ServerFolder` haha).
     */
    getSubFolders(): string[] {
        return this.getChildren(true, false);
    }

    /**
     * Recursively finds all the files inside this folder's children hierarchy.
     * @param {object} options
     * @param {RegExp} options.regex The regex expresion used to filter by file name
     * @param {boolean|string} options.asObjectType set to "client" or "server" if you want File or ServerFile objects
     * @param {boolean} options.addDirectoryPath if true, the function will return absolute paths.
     * @returns {Array<string>} Paths list of all subfiles, relative to this folder.
     */
    getAllFiles(options: GetFilesOptions & { asObjectType: "server" }): ServerFile[];
    getAllFiles(options: GetFilesOptions & { asObjectType: "client" | true }): File[];
    getAllFiles(options?: GetFilesOptions & { asObjectType?: false, addDirectoryPath?: boolean }): string[];
    getAllFiles(options: GetFilesOptions & { addDirectoryPath?: boolean } = {}): string[] | File[] {
        const { regex, asObjectType, addDirectoryPath } = options;
        const paths = [
            ...filterNames(this.getChildren(false, true), regex),
            ...this.getSubFolders().flatMap(
                directory => this.getFolder(directory).getAllFiles({ regex }).map(
                    filePath => directory + "/" + filePath
                )
            )
        ];

        if (asObjectType) {
            return this.toObjects(paths, asObjectType);
        }
        return addDirectoryPath ? paths.map(filePath => this.getPathOf(filePath)) : paths;
    }

    /**
     * Returns files which are direct children of the current folder.
     * @param {object} options
     * @param {RegExp} options.regex used to filter the list
     * @param {boolean|string} options.asObjectType set to "client" or "server" if you want File or ServerFile objects
     * @returns {Array<string> | Array<File> | Array<ServerFile>} An array with the name of all the `File`s inside the directory
     */
    getFiles(options: GetFilesOptions & { asObjectType: "server" }): ServerFile[];
    getFiles(options: GetFilesOptions & { asObjectType: "client" | true }): File[];
    getFiles(options?: GetFilesOptions & { asObjectType?: false }): string[];
    getFiles({ regex, asObjectType }: GetFilesOptions = {}): string[] | File[] {
        const names = filterNames(this.getChildren(false, true), regex);
        return asObjectType ? this.toObjects(names, asObjectType) : names;
    }

    private getPathOf(relativePath: string): string {
        return this.getFullPath().replace(/\/$/, "") + "/" + relativePath;
    }

    private toObjects(paths: string[], asObjectType: "server" | "client" | true): File[] {
        const FileClass = asObjectType === "server" ? ServerFile : File;
        return paths.map(filePath => new FileClass({ filePath: this.getPathOf(filePath) }));
    }

    /**
     * @param {RegExp} regex pattern to search in the folder's files content
     * @returns {ServerFile | undefined} The first file which content's match the regex
     */
    getFileWithContent(regex: RegExp | string): ServerFile | undefined {
        return this.getAllFiles({ asObjectType: "server" }).find(file => file.getText().match(regex));
    }

    /**
     * @param {RegExp} regex pattern to search in the folder's files content
     * @returns {Array<ServerFile>} All files which match regex pattern content
     */
    getAllFilesWithContent(regex: RegExp | string | false = false): ServerFile[] {
        const files = this.getAllFiles({ asObjectType: "server" });
        return regex ? files.filter(file => file.getText().match(regex)) : files;
    }

    /** @returns {boolean} */
    exists(): boolean {
        return fs.lstatSync(this.getFullPath(), { throwIfNoEntry: false })?.isDirectory() ?? false;
    }

    /**
     * Resolves a path relative to this folder. It may come from a user: it cannot leave the folder.
     * @returns {string | null} The absolute path, `null` if it would be outside of the folder.
     */
    private resolveInside(relativePath: string): string | null {
        const root = path.resolve(this.getFullPath());
        const target = path.resolve(root, relativePath);
        const relative = path.relative(root, target);
        const isInside = relative !== "" && relative !== ".." && !relative.startsWith(".." + path.sep) && !path.isAbsolute(relative);
        return isInside && !relativePath.includes("\0") ? target : null;
    }

    /**
     * A file of this folder, whether it exists or not.
     * @param {string} relativePath such as `images/logo.png`
     * @throws {RangeError} if the path leaves the folder
     */
    getFile(relativePath: string): ServerFile {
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
    findFile(relativePath: string): ServerFile | null {
        const filePath = this.resolveInside(relativePath);
        const isFile = filePath !== null && fs.statSync(filePath, { throwIfNoEntry: false })?.isFile();
        return isFile ? new ServerFile({ filePath }) : null;
    }

    /**
     * A folder of this folder, whether it exists or not.
     * @throws {RangeError} if the path leaves the folder
     */
    getFolder(relativePath: string): ServerFolder {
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
    async getStats(folderPath = this.getFullPath()): Promise<FolderStats> {
        const children = await fs.promises.readdir(folderPath);
        const stats = await Promise.all(children.map(
            async (child): Promise<FolderStats> => {
                const childPath = path.join(folderPath, child);
                const childStats = await fs.promises.lstat(childPath);
                return childStats.isDirectory() ?
                    this.getStats(childPath)
                : {
                    size_in_bytes: childStats.size,
                    oldest_modification_date: childStats.mtime,
                    last_modification_date: childStats.mtime
                };
            }
        ));

        return stats.reduce(
            (total, { size_in_bytes, oldest_modification_date: oldest, last_modification_date: last }) => ({
                size_in_bytes: total.size_in_bytes + size_in_bytes,
                oldest_modification_date: pickDate(total.oldest_modification_date, oldest, (a, b) => a < b),
                last_modification_date: pickDate(total.last_modification_date, last, (a, b) => a > b)
            }),
            { size_in_bytes: 0, oldest_modification_date: null, last_modification_date: null }
        );
    }

    /**
     * Create the folder if it does not exists already and returns it.
     * @returns {ServerFolder} this, allowing method chaining as `.create().copyTo("../otherFolder")` using [fluent interface](https://en.wikipedia.org/wiki/Fluent_interface)
     */
    create(): this {
        fs.mkdirSync(this.getFullPath(), { recursive: true });

        return this;
    }

    /**
     * Create the folder if it does not exists already and returns it.
     * @returns {ServerFolder} this, allowing method chaining as `.create().copyTo("../otherFolder")` using [fluent interface](https://en.wikipedia.org/wiki/Fluent_interface)
    */
    save(): this {
        return this.create();
    }

    /**
     * If file exists, rename it on disk.
     * @param {string} newName 
     * @returns {ServerFolder} this
     */
    rename(newName: string): this {
        if(this.exists()) {
            fs.renameSync(this.getFullPath(), this.parentFolderPath + "/" + newName);
        } else {
            console.error(`Cannot rename folder on disk, you may use the create method first, because this does not exists yet : \n%o\n`, this);
        }

        this.name = newName;
        return this;
    }

    /** Content data is still present when we delete file on disk, it allows `CTRL + Z` */
    delete(): this {
        if(this.exists()) {
            fs.rmSync(this.getFullPath(), { recursive: true, force: true });
        } else {
            console.error("Folder does not exists :( - " + this.getFullPath());
        }

        return this;
    }

    /** Delete all subfiles and subfolders */
    emptyContent(): this {
        return this.delete().create();
    }
    
    /**
     * Move the folder and it's content to the target path
     * @param {string} targetPath where do we want to move it ?
     * @returns {ServerFolder} this
     */
    moveTo(targetPath: string): this {
        targetPath = path.resolve(this.parentFolderPath, targetPath);
        if (new ServerFolder({folderPath: targetPath}).exists()) {
            // Nothing moved: this object still describes the original folder
            console.error("Target destination already exists !");
            return this;
        }
        if(this.exists()) {
            fs.mkdirSync(path.dirname(targetPath), { recursive: true });
            fs.renameSync(this.getFullPath(), targetPath);
        }
        this.name = path.basename(targetPath);
        this.parentFolderPath = toSlashes(path.dirname(targetPath));

        return this;
    }

    /**
     * Copy the folder and it's content to the target path
     * @param {string} targetPath where do we want to copy it ?
     * @returns {ServerFolder} the new folder object
     */
    copyTo(targetPath: string): ServerFolder {
        const newPath = path.resolve(this.parentFolderPath, targetPath)
        fs.cpSync(
            this.getFullPath(),
            newPath, {
                recursive: true,
                force: true
            }
        );
        
        return new ServerFolder({
            folderPath: newPath
        });
    }
}

class ServerFile extends File {
    parentFolder: Folder;
    /** Empty if the file does not exist. */
    stats: fs.Stats | Record<string, never> = {};
    size_in_bytes = 0;
    lastModifiedDate: Date | null = null;
    creationDate: Date | null = null;

    constructor({
        folderPath,
        name,
        extension = "",
        filePath,
        content = "",
        onChange,
        onChangeParams
    }: ServerFileProps) {
        const props = {
            folderPath,
            name,
            extension,
            filePath,
            content,
        };

        super(props);

        this.parentFolder = new Folder({
            folderPath: this.folderPath
        });

        if(this.exists()) {
            this.getStats();
        }
        
        if(onChange && typeof onChange === "function") {
            onChange(this, onChangeParams);
        }
    }

    /** @returns {boolean} */
    exists(): boolean {
        return fs.existsSync(this.getFullPath());
    }

    /**
     * Loads the content of the file on disk.
     * @returns {ServerFile} this
     */
    read(): this {
        if (this.exists()) {
            if(this.getStats().size < MAX_BUFFER_SIZE) {
                this.setContent(
                    fs.readFileSync(
                        this.getFullPath()
                    )
                );
            } else {
                this.setContent(
                    fs.createReadStream( this.getFullPath() )
                );
            }
        } else {
            console.error( "The " + this.extension +
                " file named " + this.name + " has not been found at path " + this.getFullPath()
            );
        }
        return this;
    }

    /**
     * @returns {Buffer|fs.ReadStream} The file content as a Buffer or a ReadStream if the file is too big.
     */
    getContent(): FileContent {
        return this.read().content;
    }

    /**
     * @returns {string} The content of a text file, as it is on disk.
     * @throws if there is no such file
     */
    getText(): string {
        const text = fs.readFileSync(this.getFullPath(), "utf8");
        this.setContent(text);
        return text;
    }

    /** @returns {string} Path relative to a folder, always with `/` as separator: `images/logo.png` */
    getRelativePath(from: Folder | string): string {
        const folderPath = typeof from === "string" ? from : from.getFullPath();
        return toSlashes(path.relative(folderPath, this.getFullPath()));
    }

    /**
     * Write file on disk using the object data.
     * @returns {ServerFile} this
     */
    create(): this {
        return this.save();
    }

    /**
     * Write file on disk using the object data.
     * @returns {ServerFile} this
     */
    save(): this {
        const { content } = this;
        if (content instanceof fs.ReadStream) {
            throw new Error(`${this.getFullPath()} is too big to be saved from its content, use copyTo or moveTo instead`);
        }
        new ServerFolder({ folderPath: this.folderPath }).create();
        fs.writeFileSync(this.getFullPath(), content ?? "");

        this.getStats();
        return this;
    }

    /**
     * @param {string} newName with its extension
     * @returns {ServerFile} the renamed file
     */
    rename(newName: string): this {
        if(this.exists()) {
            fs.renameSync(this.getFullPath(), this.folderPath + "/" + newName);
        } else {
            console.error(`Cannot rename file on disk, you may use the create method first, because this does not exists yet : \n%o\n`, this);
        }

        this.setFileName(newName);
        return this;
    }

    /**
     * @returns {ServerFile} the file "cache" that has been deleted on disk.
     */
    delete(): this {
        if(this.exists()) {
            fs.unlinkSync(this.getFullPath());
            this.stats = {}
            this.size_in_bytes = 0;
            this.lastModifiedDate = null;
            this.creationDate = null;
        } else {
            console.error(`Cannot delete file, you may use the create method first, because this does not exists yet : \n%o\n`, this);
        }
        return this;
    }

    /**
     * @returns {fs.Stats}
     */
    getStats(): fs.Stats {
        const stats = fs.statSync(this.getFullPath());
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
    moveTo(relativeFolderPath: string): this {
        const newFolderPath = path.resolve(this.folderPath, relativeFolderPath);
        new ServerFolder({ folderPath: newFolderPath }).create();
        fs.renameSync(this.getFullPath(), path.join(newFolderPath, this.getFileName()));
        this.folderPath = toSlashes(newFolderPath);
        this.parentFolder = new Folder({ folderPath: this.folderPath });
        return this;
    }

    /**
     * @param {string} relativeFolderPath 
     * @returns {ServerFile} the copied file.
     */
    copyTo(relativeFolderPath: string): ServerFile {
        const newPath = path.join(path.resolve(this.folderPath, relativeFolderPath), this.getFileName());
        fs.cpSync(
            this.getFullPath(),
            newPath, {
                recursive: true,
                force: true
            }
        );
        
        return new ServerFile({
            filePath: newPath
        });
    }

    /**
     * Replaces all the matches in the content. Use `save` to write it on disk.
     * @param {RegExp|string} regex a regex needs the `g` flag
     * @returns {ServerFile} this
     */
    searchAndReplace(regex: RegExp | string, replaceValue: string): this {
        const isLoaded = Buffer.isBuffer(this.content) || (typeof this.content === "string" && this.content !== "");
        const text = isLoaded ? String(this.content) : this.getText();
        return this.setContent(text.replaceAll(regex, replaceValue));
    }

    /**
     * @param {string} targetPath 
     * @returns {ServerFile} the saved file.
     */
    saveAs(targetPath: string): ServerFile {
        const filePath = path.resolve(this.folderPath, targetPath);
        return new ServerFile({ filePath, content: this.content }).create();
    }
}

export {
    ServerFile,
    ServerFolder
};
