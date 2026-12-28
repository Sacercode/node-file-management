"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const awesome_js_regex_1 = require("@editide/awesome-js-regex");
class Parser {
    lines = [];
    currentLineIndex;
    currentCharacterIndex;
    /** `undefined` after the last one. */
    currentLine;
    currentCharacter;
    constructor({ lines, currentLineIndex = 0, currentCharacterIndex = 0, } = {}) {
        if (typeof lines == "string") {
            this.lines = lines.split("\n");
        }
        else if (Array.isArray(lines)) {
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
        if (this.currentLine && this.currentCharacterIndex + 1 < this.currentLine.length) {
            this.currentCharacterIndex += 1;
        }
        else {
            this.nextLine();
        }
        this.updateCurrent();
    }
    updateCurrent() {
        this.currentLine = this.lines[this.currentLineIndex];
        if (this.currentLine) {
            this.currentCharacter = this.currentLine[this.currentCharacterIndex];
        }
    }
    /** @returns {Array<string>} The lines up to the end of the current `{ }` block. */
    parseContext(isCondition = false) {
        const contextCode = [];
        let contextDepth = 1;
        do {
            this.nextLine();
            if (!this.currentLine ||
                (isCondition
                    && (this.currentLine.match(awesome_js_regex_1.closeBracket)
                        && (this.currentLine.match(awesome_js_regex_1.nextConditionRegex)
                            || this.currentLine.match(awesome_js_regex_1.hasFailScriptRegex))))) {
                break;
            }
            if (this.currentLine.match(awesome_js_regex_1.closeBracket)) {
                contextDepth--;
            }
            if (this.currentLine.match(awesome_js_regex_1.openBracket)) {
                contextDepth++;
            }
            if (contextDepth != 0) {
                contextCode.push(this.currentLine);
            }
        } while (contextDepth != 0);
        return contextCode;
    }
}
exports.default = Parser;
