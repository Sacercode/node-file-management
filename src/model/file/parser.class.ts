import { closeBracket, openBracket, hasFailScriptRegex, nextConditionRegex } from "@editide/awesome-js-regex";

class Parser {
    lines: string[] = [];
    currentLineIndex: number;
    currentCharacterIndex: number;
    /** `undefined` after the last one. */
    currentLine?: string;
    currentCharacter?: string;

    constructor({
        lines,
        currentLineIndex = 0,
        currentCharacterIndex = 0,
    }: { lines?: string | string[], currentLineIndex?: number, currentCharacterIndex?: number } = {}) {
        if(typeof lines == "string") {
            this.lines = lines.split("\n");
        } else if (Array.isArray(lines)) {
            this.lines = lines;
        }
        this.currentLineIndex = currentLineIndex;
        this.currentCharacterIndex = currentCharacterIndex;
        this.updateCurrent();
    }

    nextLine() {
        this.currentLineIndex = this.currentLineIndex + 1;
        this.currentCharacterIndex = 0;
        this.updateCurrent();
    }

    nextCharacter() {
        if(this.currentLine && this.currentCharacterIndex + 1 < this.currentLine.length) {
            this.currentCharacterIndex += 1;
        } else {
            this.nextLine();
        }
        this.updateCurrent();
    }

    updateCurrent() {
        this.currentLine = this.lines[this.currentLineIndex];
        if(this.currentLine) {
            this.currentCharacter = this.currentLine[this.currentCharacterIndex];
        }
    }

    /** @returns {Array<string>} The lines up to the end of the current `{ }` block. */
    parseContext(isCondition = false): string[] {
        const contextCode: string[] = [];
        let contextDepth = 1;
        
        do {
            this.nextLine();
            if(
                !this.currentLine ||
                (
                    isCondition
                    && (
                        this.currentLine.match(closeBracket)
                        && (
                            this.currentLine.match(nextConditionRegex)
                            || this.currentLine.match(hasFailScriptRegex)
                        )
                    )
                )
            ) {
                break;
            }

            if ( this.currentLine.match(closeBracket) ) {
                contextDepth--;
            }
            if ( this.currentLine.match(openBracket) ) {
                contextDepth++;
            }
            if (contextDepth != 0) {
                contextCode.push(this.currentLine);
            }
        } while (contextDepth != 0);

        return contextCode;
    }
    
}

export default Parser;
