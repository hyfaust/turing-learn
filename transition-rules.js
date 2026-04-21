;(function (global) {
    const DEFAULT_FILENAME = 'transition-rules.json';
    const EMPTY_PRESET = {
        name: 'Untitled Transition Rules',
        description: '',
        tape: ['B'],
        initialState: 'q0',
        haltingStates: ['q_halt'],
        transitions: {}
    };

    function normalizeDirection(direction) {
        const value = String(direction || '').trim().toUpperCase();
        if (value !== 'L' && value !== 'R') {
            throw new Error(`Invalid move direction "${direction}". Use "L" or "R".`);
        }
        return value;
    }

    function normalizeTape(tape) {
        if (!Array.isArray(tape) || tape.length === 0) {
            return ['B'];
        }

        return tape.map(symbol => String(symbol));
    }

    function normalizeHaltingStates(states) {
        if (!Array.isArray(states) || states.length === 0) {
            return ['q_halt'];
        }

        const normalized = states.map(state => String(state).trim()).filter(Boolean);
        return normalized.length > 0 ? normalized : ['q_halt'];
    }

    function normalizeTransitions(source) {
        const transitions = {};

        for (const [key, value] of Object.entries(source || {})) {
            if (!value || typeof value !== 'object' || Array.isArray(value)) {
                throw new Error(`Invalid transition entry for "${key}".`);
            }

            const nextState = String(value.nextState || '').trim();
            const writeSymbol = String(value.writeSymbol || '').trim();
            const direction = normalizeDirection(value.direction);

            if (!nextState || !writeSymbol) {
                throw new Error(`Transition "${key}" must define nextState and writeSymbol.`);
            }

            transitions[key] = {
                nextState,
                writeSymbol,
                direction
            };
        }

        return transitions;
    }

    function createBlankPreset() {
        return {
            name: EMPTY_PRESET.name,
            description: EMPTY_PRESET.description,
            tape: [...EMPTY_PRESET.tape],
            initialState: EMPTY_PRESET.initialState,
            haltingStates: [...EMPTY_PRESET.haltingStates],
            transitions: {}
        };
    }

    function buildPreset(data = {}) {
        const source = data.transitions && typeof data.transitions === 'object' && !Array.isArray(data.transitions)
            ? data
            : { transitions: data };

        return {
            name: String(source.name || EMPTY_PRESET.name),
            description: String(source.description || EMPTY_PRESET.description),
            tape: normalizeTape(source.tape),
            initialState: String(source.initialState || EMPTY_PRESET.initialState),
            haltingStates: normalizeHaltingStates(source.haltingStates),
            transitions: normalizeTransitions(source.transitions)
        };
    }

    function serializePreset(preset) {
        return JSON.stringify(buildPreset(preset), null, 2);
    }

    function parsePreset(jsonText) {
        const parsed = JSON.parse(jsonText);
        return buildPreset(parsed);
    }

    function buildMachinePreset(machine, name = 'Transition Rules') {
        return buildPreset({
            name,
            tape: machine.tape,
            initialState: machine.initialState,
            haltingStates: machine.haltingStates,
            transitions: machine.transitions
        });
    }

    function downloadText(filename, text, mimeType = 'application/json') {
        const blob = new Blob([text], { type: `${mimeType};charset=utf-8` });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename || DEFAULT_FILENAME;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
    }

    function escapeHtml(text) {
        return String(text)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
    }

    function highlightJson(jsonText) {
        const escaped = escapeHtml(jsonText);
        return escaped.replace(
            /("(?:\\.|[^"\\])*"(?=\s*:))|("(?:\\.|[^"\\])*")|(-?\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|\b(true|false|null)\b|([{}\[\],:])/g,
            (_match, key, string, number, bool, punctuation) => {
                if (key) return `<span class="json-key">${key}</span>`;
                if (string) return `<span class="json-string">${string}</span>`;
                if (number) return `<span class="json-number">${number}</span>`;
                if (bool) return `<span class="json-boolean">${bool}</span>`;
                if (punctuation) return `<span class="json-punctuation">${punctuation}</span>`;
                return _match;
            }
        );
    }

    function splitSymbols(value) {
        return String(value || '')
            .split(/\s+/)
            .map(token => token.trim())
            .filter(Boolean);
    }

    function joinSymbols(symbols) {
        return Array.isArray(symbols) ? symbols.join(' ') : '';
    }

    class TransitionRulesEditor {
        constructor() {
            this.root = document.querySelector('.rules-page');
            if (!this.root) {
                return;
            }

            this.nameInput = document.getElementById('preset-name');
            this.descriptionInput = document.getElementById('preset-description');
            this.tapeInput = document.getElementById('preset-tape');
            this.initialStateInput = document.getElementById('preset-initial-state');
            this.haltingStatesInput = document.getElementById('preset-halting-states');
            this.rulesBody = document.getElementById('rules-body');
            this.previewEl = document.getElementById('rules-preview');
            this.statusEl = document.getElementById('rules-status');
            this.summaryStateEl = document.getElementById('summary-state');
            this.summaryTapeEl = document.getElementById('summary-tape');
            this.summaryHaltsEl = document.getElementById('summary-halting-states');
            this.summaryTransitionsEl = document.getElementById('summary-transitions');
            this.summaryCharsEl = document.getElementById('summary-chars');
            this.fileInput = document.getElementById('rules-file-input');
            this.newTemplateBtn = document.getElementById('new-template-btn');
            this.addRuleBtn = document.getElementById('add-rule-btn');
            this.clearRulesBtn = document.getElementById('clear-rules-btn');
            this.importBtn = document.getElementById('import-rules-btn');
            this.exportBtn = document.getElementById('export-rules-btn');
            this.copyBtn = document.getElementById('copy-rules-btn');

            this.bindEvents();
            this.applyPreset(createBlankPreset(), { focusFirstField: true, silent: true });
        }

        bindEvents() {
            this.newTemplateBtn.addEventListener('click', () => this.applyPreset(createBlankPreset(), { focusFirstField: true }));
            this.addRuleBtn.addEventListener('click', () => this.addRuleRow({}, true));
            this.clearRulesBtn.addEventListener('click', () => this.clearRules());
            this.importBtn.addEventListener('click', () => this.fileInput.click());
            this.exportBtn.addEventListener('click', () => this.exportPreset());
            this.copyBtn.addEventListener('click', () => this.copyPreview());

            this.fileInput.addEventListener('change', (event) => {
                const [file] = event.target.files || [];
                if (file) {
                    this.importFile(file);
                }
                event.target.value = '';
            });

            [this.nameInput, this.descriptionInput, this.tapeInput, this.initialStateInput, this.haltingStatesInput]
                .forEach(input => input.addEventListener('input', () => this.renderPreview()));
        }

        clearRules() {
            this.rulesBody.innerHTML = '';
            this.addRuleRow({}, false);
            this.renderPreview();
            this.setStatus('Rules cleared.');
        }

        addRuleRow(rule = {}, focusRow = false) {
            const row = document.createElement('tr');
            row.className = 'rule-row';
            row.innerHTML = `
                <td><input type="text" class="rule-field" data-field="currentState" value="${this.escapeValue(rule.currentState)}" placeholder="q0"></td>
                <td><input type="text" class="rule-field" data-field="readSymbol" value="${this.escapeValue(rule.readSymbol)}" placeholder="a"></td>
                <td><input type="text" class="rule-field" data-field="nextState" value="${this.escapeValue(rule.nextState)}" placeholder="q1"></td>
                <td><input type="text" class="rule-field" data-field="writeSymbol" value="${this.escapeValue(rule.writeSymbol)}" placeholder="b"></td>
                <td>
                    <select class="rule-field" data-field="direction">
                        <option value="L" ${String(rule.direction || 'R').toUpperCase() === 'L' ? 'selected' : ''}>L</option>
                        <option value="R" ${String(rule.direction || 'R').toUpperCase() === 'R' ? 'selected' : ''}>R</option>
                    </select>
                </td>
                <td><button type="button" class="btn btn-danger btn-sm delete-rule-btn">✕</button></td>
            `;

            this.bindRowEvents(row);
            this.rulesBody.appendChild(row);
            this.renderPreview();

            if (focusRow) {
                row.querySelector('[data-field="currentState"]').focus();
            }

            return row;
        }

        bindRowEvents(row) {
            row.querySelector('.delete-rule-btn').addEventListener('click', () => {
                row.remove();
                if (this.rulesBody.querySelectorAll('tr').length === 0) {
                    this.addRuleRow({}, false);
                }
                this.renderPreview();
            });

            row.querySelectorAll('.rule-field').forEach(field => {
                field.addEventListener('input', () => this.renderPreview());
                field.addEventListener('keydown', (event) => this.handleRuleKeydown(event, row, field));
            });
        }

        handleRuleKeydown(event, row, field) {
            if (event.key !== 'Enter' && event.key !== 'Tab') {
                return;
            }

            const fields = Array.from(row.querySelectorAll('.rule-field'));
            const lastField = fields[fields.length - 1];
            const currentIndex = fields.indexOf(field);

            if (event.key === 'Enter') {
                event.preventDefault();
                this.focusNextField(row, currentIndex);
                return;
            }

            if (event.key === 'Tab' && !event.shiftKey && field === lastField && this.isLastRow(row)) {
                event.preventDefault();
                const newRow = this.addRuleRow({}, true);
                newRow.classList.add('row-highlight');
                window.setTimeout(() => newRow.classList.remove('row-highlight'), 400);
            }
        }

        focusNextField(row, currentIndex) {
            const rows = Array.from(this.rulesBody.querySelectorAll('tr'));
            const rowIndex = rows.indexOf(row);
            const fields = Array.from(row.querySelectorAll('.rule-field'));

            if (currentIndex < fields.length - 1) {
                fields[currentIndex + 1].focus();
                return;
            }

            if (rowIndex < rows.length - 1) {
                const nextRowFields = Array.from(rows[rowIndex + 1].querySelectorAll('.rule-field'));
                nextRowFields[0].focus();
                return;
            }

            const newRow = this.addRuleRow({}, true);
            newRow.classList.add('row-highlight');
            window.setTimeout(() => newRow.classList.remove('row-highlight'), 400);
        }

        isLastRow(row) {
            const rows = this.rulesBody.querySelectorAll('tr');
            return rows[rows.length - 1] === row;
        }

        escapeValue(value) {
            return String(value || '')
                .replace(/&/g, '&amp;')
                .replace(/"/g, '&quot;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;');
        }

        collectPreset() {
            const transitions = {};
            const rows = Array.from(this.rulesBody.querySelectorAll('tr'));

            rows.forEach(row => {
                const currentState = row.querySelector('[data-field="currentState"]').value.trim();
                const readSymbol = row.querySelector('[data-field="readSymbol"]').value.trim();
                const nextState = row.querySelector('[data-field="nextState"]').value.trim();
                const writeSymbol = row.querySelector('[data-field="writeSymbol"]').value.trim();
                const direction = row.querySelector('[data-field="direction"]').value.trim();

                if (currentState && readSymbol && nextState && writeSymbol) {
                    transitions[`${currentState},${readSymbol}`] = {
                        nextState,
                        writeSymbol,
                        direction: normalizeDirection(direction)
                    };
                }
            });

            return buildPreset({
                name: this.nameInput.value.trim(),
                description: this.descriptionInput.value.trim(),
                tape: splitSymbols(this.tapeInput.value),
                initialState: this.initialStateInput.value.trim(),
                haltingStates: splitSymbols(this.haltingStatesInput.value).map(state => state.trim()),
                transitions
            });
        }

        applyPreset(preset, options = {}) {
            const normalized = buildPreset(preset);

            this.nameInput.value = normalized.name;
            this.descriptionInput.value = normalized.description;
            this.tapeInput.value = joinSymbols(normalized.tape);
            this.initialStateInput.value = normalized.initialState;
            this.haltingStatesInput.value = normalized.haltingStates.join(' ');

            this.rulesBody.innerHTML = '';
            const transitionEntries = Object.entries(normalized.transitions);

            if (transitionEntries.length === 0) {
                this.addRuleRow({}, false);
            } else {
                transitionEntries.forEach(([key, value]) => {
                    const [currentState, readSymbol] = key.split(',');
                    this.addRuleRow({
                        currentState,
                        readSymbol,
                        nextState: value.nextState,
                        writeSymbol: value.writeSymbol,
                        direction: value.direction
                    }, false);
                });
            }

            this.renderPreview();

            if (options.focusFirstField) {
                this.nameInput.focus();
            }

            if (!options.silent) {
                this.setStatus('Template loaded.');
            }
        }

        renderPreview() {
            let preset;
            try {
                preset = this.collectPreset();
                const json = serializePreset(preset);
                this.previewEl.innerHTML = highlightJson(json);
                this.updateSummary(preset, json);
                this.setStatus('Ready.');
            } catch (error) {
                this.previewEl.textContent = error.message;
                this.updateSummary(null, '');
                this.setStatus(error.message);
            }
        }

        updateSummary(preset, jsonText) {
            if (!preset) {
                this.summaryStateEl.textContent = '—';
                this.summaryTapeEl.textContent = '—';
                this.summaryHaltsEl.textContent = '—';
                this.summaryTransitionsEl.textContent = '—';
                this.summaryCharsEl.textContent = '—';
                return;
            }

            this.summaryStateEl.textContent = preset.initialState || 'q0';
            this.summaryTapeEl.textContent = joinSymbols(preset.tape);
            this.summaryHaltsEl.textContent = preset.haltingStates.join(', ');
            this.summaryTransitionsEl.textContent = String(Object.keys(preset.transitions).length);
            this.summaryCharsEl.textContent = String(jsonText.length);
        }

        setStatus(message) {
            this.statusEl.textContent = message;
        }

        async importFile(file) {
            try {
                const text = await file.text();
                const preset = parsePreset(text);
                this.applyPreset(preset);
                this.setStatus(`Imported ${file.name}.`);
            } catch (error) {
                this.setStatus(`Import failed: ${error.message}`);
                console.error(error);
            }
        }

        exportPreset() {
            const preset = this.collectPreset();
            const json = serializePreset(preset);
            downloadText(DEFAULT_FILENAME, json);
            this.setStatus(`Exported ${DEFAULT_FILENAME}.`);
        }

        async copyPreview() {
            const preset = this.collectPreset();
            const json = serializePreset(preset);

            if (!navigator.clipboard || !navigator.clipboard.writeText) {
                this.setStatus('Clipboard access is not available in this browser context.');
                return;
            }

            try {
                await navigator.clipboard.writeText(json);
                this.setStatus('Preview JSON copied to clipboard.');
            } catch (error) {
                this.setStatus(`Copy failed: ${error.message}`);
            }
        }
    }

    global.TransitionRulesIO = {
        buildPreset,
        buildMachinePreset,
        createBlankPreset,
        downloadText,
        escapeHtml,
        highlightJson,
        parsePreset,
        serializePreset,
        splitSymbols
    };

    document.addEventListener('DOMContentLoaded', () => {
        new TransitionRulesEditor();
    });
})(window);
