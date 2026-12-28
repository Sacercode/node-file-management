import type { ReadStream } from "node:fs";
export type FileContent = string | NodeJS.ArrayBufferView | ReadStream;
export interface FileProps {
    folderPath?: string;
    /** With its extension, unless it is given separately. */
    name?: string;
    extension?: string;
    /** Full path, instead of the three other ones. */
    filePath?: string;
    content?: FileContent;
    onChange?: (file: any, params?: unknown) => void;
    onChangeParams?: unknown;
}
declare class File {
    folderPath: string;
    /** Without its extension. */
    name: string;
    extension?: string;
    content: FileContent;
    constructor({ folderPath, name, extension, filePath, content, onChange, onChangeParams }: FileProps);
    /**
     * This function will extract the folder path, the name, and the extension.
     * @param {string} filePath
     */
    buildFileFromFilePath(filePath: string): void;
    /**
     * Separates the name from the extension.
     * @param {string} fileNameWithExtension
     */
    protected setFileName(fileNameWithExtension: string): void;
    /**
     * Build the file with the separate parameters.
     * folderPath and name are required.
     * @param {string} folderPath
     * @param {string} name
     * @param {?string} extension
     */
    buildFileFromFolderPathAndName(folderPath: string, name: string, extension?: string): void;
    /** @returns {File} this */
    setContent(content: FileContent): this;
    /** @returns {string} The name with its extension: `README.md` */
    getFileName(): string;
    /** @returns {string} The absolute full path including file's folder path, with file name and extension. */
    getFullPath(): string;
}
export default File;
