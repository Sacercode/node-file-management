"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const node_path_1 = __importDefault(require("node:path"));
class File {
    folderPath;
    /** Without its extension. */
    name;
    extension;
    content;
    constructor({ folderPath, name, extension, filePath, content = "", onChange, onChangeParams }) {
        // Sanitazing the path separator to always be a slash "/"
        folderPath = folderPath && folderPath.replaceAll(node_path_1.default.sep, '/');
        name = name && name.replaceAll(node_path_1.default.sep, '/');
        filePath = filePath && filePath.replaceAll(node_path_1.default.sep, '/');
        if (filePath) {
            this.buildFileFromFilePath(filePath);
        }
        else {
            this.buildFileFromFolderPathAndName(folderPath ?? "", name ?? "", extension);
        }
        this.setContent(content);
        if (onChange && typeof onChange === "function") {
            onChange(this, onChangeParams);
        }
    }
    /**
     * This function will extract the folder path, the name, and the extension.
     * @param {string} filePath
     */
    buildFileFromFilePath(filePath) {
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
    setFileName(fileNameWithExtension) {
        this.extension = undefined;
        /** Handling extensions */
        if (fileNameWithExtension.includes(".")) {
            const fileName = fileNameWithExtension.split(".");
            this.extension = fileName.pop();
            this.name = fileName.join("."); // If there is other dots then the extension one we put them back
        }
        else {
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
    buildFileFromFolderPathAndName(folderPath, name, extension) {
        this.folderPath = folderPath;
        if (extension) {
            this.name = name;
            this.extension = extension;
        }
        else {
            this.setFileName(name);
        }
    }
    /** @returns {File} this */
    setContent(content) {
        this.content = content;
        return this;
    }
    /** @returns {string} The name with its extension: `README.md` */
    getFileName() {
        return this.name + (this.extension ? "." + this.extension : "");
    }
    /** @returns {string} The absolute full path including file's folder path, with file name and extension. */
    getFullPath() {
        return (this.folderPath[this.folderPath.length - 1] === "/" ?
            this.folderPath
            :
                this.folderPath + "/") + this.getFileName();
    }
}
exports.default = File;
