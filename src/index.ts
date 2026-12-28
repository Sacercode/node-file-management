import File, { type FileContent, type FileProps } from "./model/file/File.class.ts";
import Folder, { type FolderProps } from "./model/folder/Folder.class.ts";
import Parser from "./model/file/parser.class.ts";
import {
    ServerFile,
    ServerFolder,
    type FolderStats,
    type GetFilesOptions,
    type ServerFileProps
} from "./model/server.ts";

export {
    File,
    ServerFile,
    Folder,
    ServerFolder,
    Parser
};

export type {
    FileContent,
    FileProps,
    FolderProps,
    FolderStats,
    GetFilesOptions,
    ServerFileProps
};
