import path from "node:path";

export interface FolderProps {
    /** Path of the parent, to be used with `name`. */
    parentFolderPath?: string;
    /** Full path, instead of the two other ones. */
    folderPath?: string;
    name?: string;
    onChange?: (folder: Folder, params?: unknown) => void;
    onChangeParams?: unknown;
}

class Folder {
    parentFolderPath: string;
    name: string;

    constructor({
        parentFolderPath = "",
        folderPath,
        name = "",
        onChange,
        onChangeParams
    }: FolderProps) {
        if(folderPath) {
            const folders = folderPath.replaceAll(path.sep, "/").split("/");
            name = folders.pop() ?? "";
            parentFolderPath = folders.join("/");
        }
        parentFolderPath = parentFolderPath.replaceAll(path.sep, "/");
        if(name) {
            this.parentFolderPath = parentFolderPath;
            this.name = name;
        } else {
            const pathAsArray = parentFolderPath.split("/");
            this.name = pathAsArray.pop() ?? "";
            this.parentFolderPath = pathAsArray.join("/");
        }
        
        if (onChange && typeof onChange === "function") {
            onChange(this, onChangeParams);
        }
    }

    /** @returns {string} The absolute full path including folder path and name. */
    getFullPath(): string {
        return (
            this.parentFolderPath[this.parentFolderPath.length - 1] === "/" ?
                this.parentFolderPath
            :
                this.parentFolderPath + "/"
        ) + this.name;
    }
}

export default Folder;
