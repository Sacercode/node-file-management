import type { ReadStream } from "node:fs";
import path from "node:path";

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

class File {
    folderPath!: string;
    /** Without its extension. */
    name!: string;
    extension?: string;
    content!: FileContent;

    constructor({
        folderPath,
        name,
        extension,
        filePath,
        content = "",
        onChange,
        onChangeParams
    }: FileProps) {
        // Sanitazing the path separator to always be a slash "/"
        folderPath = folderPath && folderPath.replaceAll(path.sep, '/');
        name = name && name.replaceAll(path.sep, '/');
        filePath = filePath && filePath.replaceAll(path.sep, '/');

        if(filePath) {
            this.buildFileFromFilePath(filePath);
        } else {
            this.buildFileFromFolderPathAndName(
                folderPath ?? "",
                name ?? "",
                extension
            );
        }
        
        this.setContent(content);

        if(onChange && typeof onChange === "function") {
            onChange(this, onChangeParams);
        }
    }

    /**
     * This function will extract the folder path, the name, and the extension.
     * @param {string} filePath
     */
    buildFileFromFilePath(filePath: string) {
        const filePaths = filePath.split("/");
        const fileNameWithExtension = filePaths.pop() ?? "";
        // A name alone is relative to the current folder, not to the root of the disk
        this.folderPath = filePath.includes("/") ? filePaths.join("/") : ".";
        this.setFileName(fileNameWithExtension);
    }

    /**
     * Separates the name from the extension.
     * @param {string} fileNameWithExtension
     */
    protected setFileName(fileNameWithExtension: string) {
        this.extension = undefined;

        /** Handling extensions */
        if (fileNameWithExtension.includes(".")) {
            const fileName = fileNameWithExtension.split(".");
            this.extension = fileName.pop();
            this.name = fileName.join("."); // If there is other dots then the extension one we put them back
        } else {
            this.name = fileNameWithExtension;
        }
    }
    
    /**
     * Build the file with the separate parameters.
     * folderPath and name are required.
     * @param {string} folderPath 
     * @param {string} name 
     * @param {?string} extension
     */
    buildFileFromFolderPathAndName(folderPath: string, name: string, extension?: string) {
        this.folderPath = folderPath;
        if(extension) {
            this.name = name;
            this.extension = extension;
        } else {
            this.setFileName(name);
        }
    }
    
    /** @returns {File} this */
    setContent(content: FileContent): this {
        this.content = content;
        return this;
    }
    
    /** @returns {string} The name with its extension: `README.md` */
    getFileName(): string {
        return this.name + (this.extension ? "." + this.extension : "");
    }

    /** @returns {string} The absolute full path including file's folder path, with file name and extension. */
    getFullPath(): string {
        return (
            this.folderPath[this.folderPath.length - 1] === "/" ?
                this.folderPath
            :
                this.folderPath + "/"
        ) + this.getFileName();
    }
}

export default File;
