import fs from "node:fs";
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
declare class ServerFolder extends Folder {
    constructor({ parentFolderPath, folderPath, name }: Pick<FolderProps, "parentFolderPath" | "folderPath" | "name">);
    /**
     * Childrens are the sub directories, and / or files depending on the following parameters :
     * @param {boolean} directories
     * @param {boolean} files
     * @param {boolean} symbolicLinksAndOthers if all parameters are `true`, this will display all existant direct files whatever [type](https://nodejs.org/api/fs.html#class-fsstats) it is.
     * @returns {Array<string>} An array with the name of all the directories and / or files inside the directory
     */
    getChildren(directories: boolean, files: boolean, symbolicLinksAndOthers?: boolean): string[];
    /**
     * @returns {Array<string>} A name list of all directories which are direct children of the current one (`this instanceof ServerFolder` haha).
     */
    getSubFolders(): string[];
    /**
     * Recursively finds all the files inside this folder's children hierarchy.
     * @param {object} options
     * @param {RegExp} options.regex The regex expresion used to filter by file name
     * @param {boolean|string} options.asObjectType set to "client" or "server" if you want File or ServerFile objects
     * @param {boolean} options.addDirectoryPath if true, the function will return absolute paths.
     * @returns {Array<string>} Paths list of all subfiles, relative to this folder.
     */
    getAllFiles(options: GetFilesOptions & {
        asObjectType: "server";
    }): ServerFile[];
    getAllFiles(options: GetFilesOptions & {
        asObjectType: "client" | true;
    }): File[];
    getAllFiles(options?: GetFilesOptions & {
        asObjectType?: false;
        addDirectoryPath?: boolean;
    }): string[];
    /**
     * Returns files which are direct children of the current folder.
     * @param {object} options
     * @param {RegExp} options.regex used to filter the list
     * @param {boolean|string} options.asObjectType set to "client" or "server" if you want File or ServerFile objects
     * @returns {Array<string> | Array<File> | Array<ServerFile>} An array with the name of all the `File`s inside the directory
     */
    getFiles(options: GetFilesOptions & {
        asObjectType: "server";
    }): ServerFile[];
    getFiles(options: GetFilesOptions & {
        asObjectType: "client" | true;
    }): File[];
    getFiles(options?: GetFilesOptions & {
        asObjectType?: false;
    }): string[];
    private getPathOf;
    private toObjects;
    /**
     * @param {RegExp} regex pattern to search in the folder's files content
     * @returns {ServerFile | undefined} The first file which content's match the regex
     */
    getFileWithContent(regex: RegExp | string): ServerFile | undefined;
    /**
     * @param {RegExp} regex pattern to search in the folder's files content
     * @returns {Array<ServerFile>} All files which match regex pattern content
     */
    getAllFilesWithContent(regex?: RegExp | string | false): ServerFile[];
    /** @returns {boolean} */
    exists(): boolean;
    /**
     * Resolves a path relative to this folder. It may come from a user: it cannot leave the folder.
     * @returns {string | null} The absolute path, `null` if it would be outside of the folder.
     */
    private resolveInside;
    /**
     * A file of this folder, whether it exists or not.
     * @param {string} relativePath such as `images/logo.png`
     * @throws {RangeError} if the path leaves the folder
     */
    getFile(relativePath: string): ServerFile;
    /**
     * A file of this folder. Safe with a path given by a user.
     * @param {string} relativePath such as `images/logo.png`
     * @returns {ServerFile | null} `null` if there is no such file, or if the path leaves the folder
     */
    findFile(relativePath: string): ServerFile | null;
    /**
     * A folder of this folder, whether it exists or not.
     * @throws {RangeError} if the path leaves the folder
     */
    getFolder(relativePath: string): ServerFolder;
    /**
     * Cumulated size and dates of all the files of the folder.
     * Symbolic links are not followed: their own size and dates are used.
     */
    getStats(folderPath?: string): Promise<FolderStats>;
    /**
     * Create the folder if it does not exists already and returns it.
     * @returns {ServerFolder} this, allowing method chaining as `.create().copyTo("../otherFolder")` using [fluent interface](https://en.wikipedia.org/wiki/Fluent_interface)
     */
    create(): this;
    /**
     * Create the folder if it does not exists already and returns it.
     * @returns {ServerFolder} this, allowing method chaining as `.create().copyTo("../otherFolder")` using [fluent interface](https://en.wikipedia.org/wiki/Fluent_interface)
    */
    save(): this;
    /**
     * If file exists, rename it on disk.
     * @param {string} newName
     * @returns {ServerFolder} this
     */
    rename(newName: string): this;
    /** Content data is still present when we delete file on disk, it allows `CTRL + Z` */
    delete(): this;
    /** Delete all subfiles and subfolders */
    emptyContent(): this;
    /**
     * Move the folder and it's content to the target path
     * @param {string} targetPath where do we want to move it ?
     * @returns {ServerFolder} this
     */
    moveTo(targetPath: string): this;
    /**
     * Copy the folder and it's content to the target path
     * @param {string} targetPath where do we want to copy it ?
     * @returns {ServerFolder} the new folder object
     */
    copyTo(targetPath: string): ServerFolder;
}
declare class ServerFile extends File {
    parentFolder: Folder;
    /** Empty if the file does not exist. */
    stats: fs.Stats | Record<string, never>;
    size_in_bytes: number;
    lastModifiedDate: Date | null;
    creationDate: Date | null;
    constructor({ folderPath, name, extension, filePath, content, onChange, onChangeParams }: ServerFileProps);
    /** @returns {boolean} */
    exists(): boolean;
    /**
     * Loads the content of the file on disk.
     * @returns {ServerFile} this
     */
    read(): this;
    /**
     * @returns {Buffer|fs.ReadStream} The file content as a Buffer or a ReadStream if the file is too big.
     */
    getContent(): FileContent;
    /**
     * @returns {string} The content of a text file, as it is on disk.
     * @throws if there is no such file
     */
    getText(): string;
    /** @returns {string} Path relative to a folder, always with `/` as separator: `images/logo.png` */
    getRelativePath(from: Folder | string): string;
    /**
     * Write file on disk using the object data.
     * @returns {ServerFile} this
     */
    create(): this;
    /**
     * Write file on disk using the object data.
     * @returns {ServerFile} this
     */
    save(): this;
    /**
     * @param {string} newName with its extension
     * @returns {ServerFile} the renamed file
     */
    rename(newName: string): this;
    /**
     * @returns {ServerFile} the file "cache" that has been deleted on disk.
     */
    delete(): this;
    /**
     * @returns {fs.Stats}
     */
    getStats(): fs.Stats;
    /**
     * @param {string} relativeFolderPath
     * @returns {ServerFile} this moved file.
     */
    moveTo(relativeFolderPath: string): this;
    /**
     * @param {string} relativeFolderPath
     * @returns {ServerFile} the copied file.
     */
    copyTo(relativeFolderPath: string): ServerFile;
    /**
     * Replaces all the matches in the content. Use `save` to write it on disk.
     * @param {RegExp|string} regex a regex needs the `g` flag
     * @returns {ServerFile} this
     */
    searchAndReplace(regex: RegExp | string, replaceValue: string): this;
    /**
     * @param {string} targetPath
     * @returns {ServerFile} the saved file.
     */
    saveAs(targetPath: string): ServerFile;
}
export { ServerFile, ServerFolder };
