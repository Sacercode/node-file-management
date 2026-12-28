declare const _default: {
    $id: string;
    title: string;
    type: string;
    properties: {
        folderPath: {
            type: string;
        };
        path: {
            type: string;
        };
        name: {
            type: string;
        };
        extension: {
            type: string;
        };
        content: {
            anyOf: {
                type: string;
            }[];
        };
    };
    required: string[];
};
export default _default;
