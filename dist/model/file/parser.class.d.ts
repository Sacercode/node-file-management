declare class Parser {
    lines: string[];
    currentLineIndex: number;
    currentCharacterIndex: number;
    /** `undefined` after the last one. */
    currentLine?: string;
    currentCharacter?: string;
    constructor({ lines, currentLineIndex, currentCharacterIndex, }?: {
        lines?: string | string[];
        currentLineIndex?: number;
        currentCharacterIndex?: number;
    });
    nextLine(): void;
    nextCharacter(): void;
    updateCurrent(): void;
    /** @returns {Array<string>} The lines up to the end of the current `{ }` block. */
    parseContext(isCondition?: boolean): string[];
}
export default Parser;
