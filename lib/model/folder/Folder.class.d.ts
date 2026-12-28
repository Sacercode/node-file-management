export interface FolderProps {
    /** Path of the parent, to be used with `name`. */
    parentFolderPath?: string;
    /** Full path, instead of the two other ones. */
    folderPath?: string;
    name?: string;
    onChange?: (folder: Folder, params?: unknown) => void;
    onChangeParams?: unknown;
}
declare class Folder {
    parentFolderPath: string;
    name: string;
    constructor({ parentFolderPath, folderPath, name, onChange, onChangeParams }: FolderProps);
    /** @returns {string} The absolute full path including folder path and name. */
    getFullPath(): string;
}
export default Folder;
