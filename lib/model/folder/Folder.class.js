"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const node_path_1 = __importDefault(require("node:path"));
class Folder {
    parentFolderPath;
    name;
    constructor({ parentFolderPath = "", folderPath, name = "", onChange, onChangeParams }) {
        if (folderPath) {
            const folders = folderPath.replaceAll(node_path_1.default.sep, "/").split("/");
            name = folders.pop() ?? "";
            parentFolderPath = folders.join("/");
        }
        parentFolderPath = parentFolderPath.replaceAll(node_path_1.default.sep, "/");
        if (name) {
            this.parentFolderPath = parentFolderPath;
            this.name = name;
        }
        else {
            const pathAsArray = parentFolderPath.split("/");
            this.name = pathAsArray.pop() ?? "";
            this.parentFolderPath = pathAsArray.join("/");
        }
        if (onChange && typeof onChange === "function") {
            onChange(this, onChangeParams);
        }
    }
    /** @returns {string} The absolute full path including folder path and name. */
    getFullPath() {
        return (this.parentFolderPath[this.parentFolderPath.length - 1] === "/" ?
            this.parentFolderPath
            :
                this.parentFolderPath + "/") + this.name;
    }
}
exports.default = Folder;
