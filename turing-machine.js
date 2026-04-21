/**
 * Turing Machine Explorer
 * Core implementation in vanilla JavaScript
 */

// ==================== Turing Machine Core ====================

class TuringMachine {
    constructor(options = {}) {
        this.tape = options.tape || ['B'];
        this.headPosition = options.headPosition || 0;
        this.currentState = options.currentState || 'q0';
        this.initialState = this.currentState;
        this.haltingStates = options.haltingStates || ['q_halt'];
        this.transitions = options.transitions || {};
        this.stepCount = 0;
        this.isRunning = false;
        this.isHalted = false;
        this.executionLog = [];
        this.speed = 500;
        this.animationTimer = null;

        // Event listeners
        this.listeners = {};
    }

    // Get symbol at current head position
    readSymbol() {
        if (this.headPosition < 0) return 'B';
        if (this.headPosition >= this.tape.length) return 'B';
        return this.tape[this.headPosition];
    }

    // Write symbol at current head position
    writeSymbol(symbol) {
        if (this.headPosition < 0) {
            // Extend tape to the left
            const padding = Math.abs(this.headPosition);
            this.tape.unshift(...Array(padding).fill('B'));
            this.tape[0] = symbol;
            this.headPosition = 0;
        } else {
            while (this.headPosition >= this.tape.length) {
                this.tape.push('B');
            }
            this.tape[this.headPosition] = symbol;
        }
    }

    // Apply transition rule
    applyTransition() {
        const readSymbol = this.readSymbol();
        const key = `${this.currentState},${readSymbol}`;
        
        if (!this.transitions[key]) {
            this.log(`No transition defined for δ(${this.currentState}, ${readSymbol})`);
            this.halt('No valid transition');
            return false;
        }

        const { nextState, writeSymbol, direction } = this.transitions[key];
        
        // Log the transition
        this.log(`δ(${this.currentState}, ${readSymbol}) → (${nextState}, ${writeSymbol}, ${direction})`);

        // Write symbol
        this.writeSymbol(writeSymbol);

        // Move head
        if (direction === 'L') {
            this.headPosition--;
        } else if (direction === 'R') {
            this.headPosition++;
        }

        // Update state
        this.currentState = nextState;
        this.stepCount++;

        // Check if halted
        if (this.haltingStates.includes(this.currentState)) {
            this.halt('Reached halting state: ' + this.currentState);
            return false;
        }

        return true;
    }

    // Execute one step
    step() {
        if (this.isHalted) {
            this.log('Machine is already halted.');
            return false;
        }

        const continued = this.applyTransition();
        this.emit('step', {
            state: this.currentState,
            headPosition: this.headPosition,
            stepCount: this.stepCount,
            tape: [...this.tape],
            isHalted: this.isHalted
        });

        return continued;
    }

    // Start continuous execution
    run() {
        if (this.isRunning || this.isHalted) return;
        
        this.isRunning = true;
        this.emit('run', { isRunning: true });
        
        const executeStep = () => {
            if (!this.isRunning || this.isHalted) return;
            
            const continued = this.step();
            if (continued) {
                this.animationTimer = setTimeout(executeStep, this.speed);
            } else {
                this.stop();
            }
        };
        
        executeStep();
    }

    // Stop continuous execution
    stop() {
        this.isRunning = false;
        if (this.animationTimer) {
            clearTimeout(this.animationTimer);
            this.animationTimer = null;
        }
        this.emit('stop', { isRunning: false });
    }

    // Reset machine to initial state
    reset() {
        this.stop();
        this.currentState = this.initialState;
        this.headPosition = 0;
        this.stepCount = 0;
        this.isHalted = false;
        this.executionLog = [];
        this.emit('reset', {
            state: this.currentState,
            headPosition: this.headPosition,
            stepCount: this.stepCount,
            tape: [...this.tape],
            isHalted: false
        });
    }

    // Halt the machine
    halt(reason = '') {
        this.isHalted = true;
        this.isRunning = false;
        this.log(`Machine halted: ${reason}`);
        this.emit('halt', { reason });
    }

    // Set tape content
    setTape(symbols) {
        this.tape = symbols.length > 0 ? [...symbols] : ['B'];
        this.reset();
    }

    // Add transition rule
    addTransition(currentState, readSymbol, nextState, writeSymbol, direction) {
        const key = `${currentState},${readSymbol}`;
        this.transitions[key] = {
            nextState,
            writeSymbol,
            direction: direction.toUpperCase()
        };
    }

    // Clear all transition rules
    clearTransitions() {
        this.transitions = {};
    }

    // Load preset configuration
    loadPreset(preset) {
        this.transitions = {};
        this.haltingStates = preset.haltingStates || ['q_halt'];
        this.currentState = preset.initialState || 'q0';
        this.initialState = this.currentState;
        
        if (preset.tape) {
            this.tape = [...preset.tape];
        }
        
        if (preset.transitions) {
            for (const [key, value] of Object.entries(preset.transitions)) {
                this.transitions[key] = value;
            }
        }
        
        this.reset();
    }

    // Logging
    log(message) {
        const entry = {
            step: this.stepCount,
            state: this.currentState,
            headPosition: this.headPosition,
            message,
            timestamp: new Date().toLocaleTimeString()
        };
        this.executionLog.push(entry);
        this.emit('log', entry);
    }

    // Event system
    on(event, callback) {
        if (!this.listeners[event]) {
            this.listeners[event] = [];
        }
        this.listeners[event].push(callback);
    }

    emit(event, data) {
        if (this.listeners[event]) {
            this.listeners[event].forEach(callback => callback(data));
        }
    }
}


// ==================== Visualization Engine ====================

class TapeRenderer {
    constructor(canvasId) {
        this.canvas = document.getElementById(canvasId);
        this.ctx = this.canvas.getContext('2d');
        this.cellWidth = 50;
        this.cellHeight = 60;
        this.visibleCells = 15;
        this.startOffset = 0;
    }

    // Render the tape
    render(tape, headPosition, currentState, isHalted) {
        const ctx = this.ctx;
        const canvas = this.canvas;
        
        // Clear canvas
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        // Calculate visible range
        const centerIndex = Math.floor(this.visibleCells / 2);
        this.startOffset = headPosition - centerIndex;
        
        const startX = (canvas.width - this.visibleCells * this.cellWidth) / 2;
        const y = 60;
        
        // Draw tape cells
        for (let i = 0; i < this.visibleCells; i++) {
            const tapeIndex = this.startOffset + i;
            const x = startX + i * this.cellWidth;
            const symbol = (tapeIndex >= 0 && tapeIndex < tape.length) ? tape[tapeIndex] : 'B';
            const isHead = tapeIndex === headPosition;
            
            // Cell background
            if (isHead) {
                ctx.fillStyle = isHalted ? '#e74c3c' : '#3498db';
            } else {
                ctx.fillStyle = i % 2 === 0 ? '#ecf0f1' : '#bdc3c7';
            }
            
            ctx.fillRect(x, y, this.cellWidth - 2, this.cellHeight);
            
            // Cell border
            ctx.strokeStyle = '#2c3e50';
            ctx.lineWidth = 2;
            ctx.strokeRect(x, y, this.cellWidth - 2, this.cellHeight);
            
            // Symbol text
            ctx.fillStyle = isHead ? '#ffffff' : '#2c3e50';
            ctx.font = 'bold 20px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(symbol, x + this.cellWidth / 2 - 1, y + this.cellHeight / 2);
            
            // Cell index (small)
            ctx.fillStyle = '#7f8c8d';
            ctx.font = '10px Arial';
            ctx.fillText(tapeIndex.toString(), x + this.cellWidth / 2 - 1, y + this.cellHeight + 12);
        }
        
        // Draw head arrow
        const headX = startX + centerIndex * this.cellWidth + this.cellWidth / 2 - 1;
        const arrowY = y - 15;
        
        ctx.fillStyle = '#e67e22';
        ctx.beginPath();
        ctx.moveTo(headX, arrowY + 10);
        ctx.lineTo(headX - 8, arrowY);
        ctx.lineTo(headX + 8, arrowY);
        ctx.closePath();
        ctx.fill();
        
        // State label
        ctx.fillStyle = '#2c3e50';
        ctx.font = 'bold 16px Arial';
        ctx.textAlign = 'center';
        ctx.fillText(`State: ${currentState}`, canvas.width / 2, 25);
        
        // Tape arrows (left and right to indicate infinite tape)
        ctx.fillStyle = '#95a5a6';
        ctx.font = '24px Arial';
        ctx.fillText('◄', 15, y + this.cellHeight / 2);
        ctx.fillText('►', canvas.width - 15, y + this.cellHeight / 2);
    }
}


// ==================== UI Controller ====================

class UIController {
    constructor(machine, renderer) {
        this.machine = machine;
        this.renderer = renderer;
        this.ruleCount = 0;
        
        this.initializeElements();
        this.bindEvents();
        this.setupMachineListeners();
        this.addInitialRuleRow();
    }

    // Initialize DOM element references
    initializeElements() {
        this.currentStateEl = document.getElementById('current-state');
        this.headPositionEl = document.getElementById('head-position');
        this.stepCountEl = document.getElementById('step-count');
        this.machineStatusEl = document.getElementById('machine-status');
        this.tapeInput = document.getElementById('tape-input');
        this.executionLog = document.getElementById('execution-log');
        this.rulesBody = document.getElementById('rules-body');
        this.exampleSelect = document.getElementById('example-select');
        this.speedSlider = document.getElementById('speed-slider');
        this.speedValue = document.getElementById('speed-value');
        
        this.stepBtn = document.getElementById('step-btn');
        this.runBtn = document.getElementById('run-btn');
        this.pauseBtn = document.getElementById('pause-btn');
        this.resetBtn = document.getElementById('reset-btn');
        this.loadTapeBtn = document.getElementById('load-tape-btn');
        this.clearTapeBtn = document.getElementById('clear-tape-btn');
        this.addRuleBtn = document.getElementById('add-rule-btn');
        this.clearRulesBtn = document.getElementById('clear-rules-btn');
        this.importRulesBtn = document.getElementById('import-rules-btn');
        this.exportRulesBtn = document.getElementById('export-rules-btn');
        this.rulesImportInput = document.getElementById('rules-import-input');
    }

    // Bind UI events
    bindEvents() {
        // Execution controls
        this.stepBtn.addEventListener('click', () => this.step());
        this.runBtn.addEventListener('click', () => this.run());
        this.pauseBtn.addEventListener('click', () => this.pause());
        this.resetBtn.addEventListener('click', () => this.reset());
        
        // Tape controls
        this.loadTapeBtn.addEventListener('click', () => this.loadTape());
        this.clearTapeBtn.addEventListener('click', () => this.clearTape());
        
        // Rule controls
        this.addRuleBtn.addEventListener('click', () => this.addRuleRow());
        this.clearRulesBtn.addEventListener('click', () => this.clearRules());
        this.importRulesBtn.addEventListener('click', () => this.rulesImportInput.click());
        this.exportRulesBtn.addEventListener('click', () => this.exportRules());
        this.rulesImportInput.addEventListener('change', (event) => this.handleRulesImport(event));
        
        // Example selection
        this.exampleSelect.addEventListener('change', (e) => this.loadExample(e.target.value));
        
        // Speed control
        this.speedSlider.addEventListener('input', (e) => {
            const speed = parseInt(e.target.value);
            this.machine.speed = speed;
            this.speedValue.textContent = `${speed}ms`;
        });
    }

    // Setup machine event listeners
    setupMachineListeners() {
        this.machine.on('step', (data) => this.updateDisplay(data));
        this.machine.on('run', () => this.updateButtons());
        this.machine.on('stop', () => this.updateButtons());
        this.machine.on('reset', (data) => this.updateDisplay(data));
        this.machine.on('halt', () => this.updateButtons());
        this.machine.on('log', (entry) => this.addLogEntry(entry));
    }

    // Update display
    updateDisplay(data) {
        this.renderer.render(data.tape, data.headPosition, data.state, data.isHalted);
        
        this.currentStateEl.textContent = data.state;
        this.headPositionEl.textContent = data.headPosition;
        this.stepCountEl.textContent = data.stepCount;
        this.machineStatusEl.textContent = data.isHalted ? 'Halted' : (this.machine.isRunning ? 'Running' : 'Ready');
        
        this.updateButtons();
    }

    // Update button states
    updateButtons() {
        this.stepBtn.disabled = this.machine.isRunning || this.machine.isHalted;
        this.runBtn.disabled = this.machine.isRunning || this.machine.isHalted;
        this.pauseBtn.disabled = !this.machine.isRunning;
        this.resetBtn.disabled = false;
    }

    // Execution control methods
    step() {
        this.machine.step();
    }

    run() {
        this.machine.run();
    }

    pause() {
        this.machine.stop();
    }

    reset() {
        this.machine.reset();
        this.renderer.render(this.machine.tape, this.machine.headPosition, this.machine.currentState, false);
        this.updateDisplay({
            tape: this.machine.tape,
            headPosition: this.machine.headPosition,
            state: this.machine.currentState,
            isHalted: false,
            stepCount: 0
        });
        this.clearLog();
    }

    // Tape operations
    loadTape() {
        const input = this.tapeInput.value.trim();
        if (input) {
            const symbols = input.split(/\s+/).filter(s => s.length > 0);
            this.machine.setTape(symbols);
            this.renderer.render(this.machine.tape, this.machine.headPosition, this.machine.currentState, false);
            this.updateDisplay({
                tape: this.machine.tape,
                headPosition: this.machine.headPosition,
                state: this.machine.currentState,
                isHalted: false,
                stepCount: 0
            });
            this.clearLog();
            this.addLogEntry({ message: `Tape loaded: ${symbols.join(' ')}`, timestamp: new Date().toLocaleTimeString() });
        }
    }

    clearTape() {
        this.tapeInput.value = '';
        this.machine.setTape(['B']);
        this.renderer.render(this.machine.tape, this.machine.headPosition, this.machine.currentState, false);
    }

    // Rule management
    addInitialRuleRow() {
        this.addRuleRow();
    }

    addRuleRow(currentState = 'q0', readSymbol = '1', nextState = 'q0', writeSymbol = '1', direction = 'R') {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td><input type="text" class="rule-input" value="${currentState}" placeholder="q0"></td>
            <td><input type="text" class="rule-input" value="${readSymbol}" placeholder="symbol"></td>
            <td><input type="text" class="rule-input" value="${nextState}" placeholder="q'"></td>
            <td><input type="text" class="rule-input" value="${writeSymbol}" placeholder="symbol"></td>
            <td>
                <select class="rule-input">
                    <option value="L" ${direction === 'L' ? 'selected' : ''}>L</option>
                    <option value="R" ${direction === 'R' ? 'selected' : ''}>R</option>
                </select>
            </td>
            <td><button class="btn btn-danger btn-sm delete-rule">✕</button></td>
        `;
        
        this.rulesBody.appendChild(row);
        this.ruleCount++;
        
        // Bind delete button
        row.querySelector('.delete-rule').addEventListener('click', () => {
            row.remove();
            this.syncRules();
        });
        
        // Bind input changes
        row.querySelectorAll('.rule-input').forEach(input => {
            input.addEventListener('change', () => this.syncRules());
        });
    }

    // Sync rules from UI to machine
    syncRules() {
        this.machine.clearTransitions();
        
        const rows = this.rulesBody.querySelectorAll('tr');
        rows.forEach(row => {
            const inputs = row.querySelectorAll('.rule-input');
            if (inputs.length >= 5) {
                const currentState = inputs[0].value.trim();
                const readSymbol = inputs[1].value.trim();
                const nextState = inputs[2].value.trim();
                const writeSymbol = inputs[3].value.trim();
                const direction = inputs[4].value.trim();
                
                if (currentState && readSymbol && nextState && writeSymbol && direction) {
                    this.machine.addTransition(currentState, readSymbol, nextState, writeSymbol, direction);
                }
            }
        });
    }

    clearRules() {
        this.rulesBody.innerHTML = '';
        this.ruleCount = 0;
        this.machine.clearTransitions();
        this.addRuleRow();
    }

    renderRulesFromTransitions(transitions) {
        this.rulesBody.innerHTML = '';
        this.ruleCount = 0;

        for (const [key, value] of Object.entries(transitions || {})) {
            const [currentState, readSymbol] = key.split(',');
            this.addRuleRow(
                currentState,
                readSymbol,
                value.nextState,
                value.writeSymbol,
                value.direction
            );
        }
    }

    applyPreset(preset, logMessage) {
        this.machine.loadPreset(preset);
        this.tapeInput.value = preset.tape ? preset.tape.join(' ') : '';
        this.renderRulesFromTransitions(preset.transitions);

        this.renderer.render(this.machine.tape, this.machine.headPosition, this.machine.currentState, false);
        this.updateDisplay({
            tape: this.machine.tape,
            headPosition: this.machine.headPosition,
            state: this.machine.currentState,
            isHalted: false,
            stepCount: 0
        });

        this.clearLog();
        if (logMessage) {
            this.addLogEntry({
                message: logMessage,
                timestamp: new Date().toLocaleTimeString()
            });
        }
    }

    // Load preset examples
    loadExample(exampleName) {
        if (!exampleName) return;
        
        const examples = this.getBuiltinExamples();
        const example = examples[exampleName];
        
        if (example) {
            this.applyPreset(example, `Loaded example: ${example.name}`);
        }
    }

    async handleRulesImport(event) {
        const [file] = event.target.files || [];
        if (!file) {
            return;
        }

        try {
            const text = await file.text();
            const preset = window.TransitionRulesIO.parsePreset(text);
            this.applyPreset(preset, `Imported rules from ${file.name}`);
        } catch (error) {
            this.addLogEntry({
                message: `Failed to import rules: ${error.message}`,
                timestamp: new Date().toLocaleTimeString()
            });
            console.error(error);
            window.alert(`Failed to import rules: ${error.message}`);
        } finally {
            event.target.value = '';
        }
    }

    exportRules() {
        const preset = window.TransitionRulesIO.buildMachinePreset(this.machine, 'Current Transition Rules');
        const serialized = window.TransitionRulesIO.serializePreset(preset);
        window.TransitionRulesIO.downloadText('transition-rules.json', serialized);
        this.addLogEntry({
            message: 'Exported current transition rules.',
            timestamp: new Date().toLocaleTimeString()
        });
    }

    // Get builtin examples
    getBuiltinExamples() {
        return {
            'binary-increment': {
                name: 'Binary Increment',
                tape: ['1', '0', '1', 'B'],
                initialState: 'q0',
                haltingStates: ['q_halt'],
                transitions: {
                    'q0,0': { nextState: 'q0', writeSymbol: '0', direction: 'R' },
                    'q0,1': { nextState: 'q0', writeSymbol: '1', direction: 'R' },
                    'q0,B': { nextState: 'q1', writeSymbol: 'B', direction: 'L' },
                    'q1,0': { nextState: 'q_halt', writeSymbol: '1', direction: 'R' },
                    'q1,1': { nextState: 'q1', writeSymbol: '0', direction: 'L' },
                    'q1,B': { nextState: 'q_halt', writeSymbol: '1', direction: 'R' }
                }
            },
            'palindrome': {
                name: 'Palindrome Detector',
                tape: ['a', 'b', 'b', 'a', 'B'],
                initialState: 'q0',
                haltingStates: ['q_accept', 'q_reject'],
                transitions: {
                    'q0,a': { nextState: 'qSeekA', writeSymbol: 'X', direction: 'R' },
                    'q0,b': { nextState: 'qSeekB', writeSymbol: 'Y', direction: 'R' },
                    'q0,X': { nextState: 'q0', writeSymbol: 'X', direction: 'R' },
                    'q0,Y': { nextState: 'q0', writeSymbol: 'Y', direction: 'R' },
                    'q0,B': { nextState: 'q_accept', writeSymbol: 'B', direction: 'R' },
                    'qSeekA,a': { nextState: 'qSeekA', writeSymbol: 'a', direction: 'R' },
                    'qSeekA,b': { nextState: 'qSeekA', writeSymbol: 'b', direction: 'R' },
                    'qSeekA,X': { nextState: 'qSeekA', writeSymbol: 'X', direction: 'R' },
                    'qSeekA,Y': { nextState: 'qSeekA', writeSymbol: 'Y', direction: 'R' },
                    'qSeekA,B': { nextState: 'qMatchA', writeSymbol: 'B', direction: 'L' },
                    'qSeekB,a': { nextState: 'qSeekB', writeSymbol: 'a', direction: 'R' },
                    'qSeekB,b': { nextState: 'qSeekB', writeSymbol: 'b', direction: 'R' },
                    'qSeekB,X': { nextState: 'qSeekB', writeSymbol: 'X', direction: 'R' },
                    'qSeekB,Y': { nextState: 'qSeekB', writeSymbol: 'Y', direction: 'R' },
                    'qSeekB,B': { nextState: 'qMatchB', writeSymbol: 'B', direction: 'L' },
                    'qMatchA,X': { nextState: 'qMatchA', writeSymbol: 'X', direction: 'L' },
                    'qMatchA,Y': { nextState: 'qMatchA', writeSymbol: 'Y', direction: 'L' },
                    'qMatchA,a': { nextState: 'qReturn', writeSymbol: 'X', direction: 'L' },
                    'qMatchA,b': { nextState: 'q_reject', writeSymbol: 'b', direction: 'R' },
                    'qMatchA,B': { nextState: 'q_accept', writeSymbol: 'B', direction: 'R' },
                    'qMatchB,X': { nextState: 'qMatchB', writeSymbol: 'X', direction: 'L' },
                    'qMatchB,Y': { nextState: 'qMatchB', writeSymbol: 'Y', direction: 'L' },
                    'qMatchB,b': { nextState: 'qReturn', writeSymbol: 'Y', direction: 'L' },
                    'qMatchB,a': { nextState: 'q_reject', writeSymbol: 'a', direction: 'R' },
                    'qMatchB,B': { nextState: 'q_accept', writeSymbol: 'B', direction: 'R' },
                    'qReturn,a': { nextState: 'qReturn', writeSymbol: 'a', direction: 'L' },
                    'qReturn,b': { nextState: 'qReturn', writeSymbol: 'b', direction: 'L' },
                    'qReturn,X': { nextState: 'qReturn', writeSymbol: 'X', direction: 'L' },
                    'qReturn,Y': { nextState: 'qReturn', writeSymbol: 'Y', direction: 'L' },
                    'qReturn,B': { nextState: 'q0', writeSymbol: 'B', direction: 'R' }
                }
            },
            'unary-addition': {
                name: 'Unary Addition (11+11=1111)',
                tape: ['1', '1', '+', '1', '1', 'B'],
                initialState: 'q0',
                haltingStates: ['q_halt'],
                transitions: {
                    'q0,1': { nextState: 'q0', writeSymbol: '1', direction: 'R' },
                    'q0,+': { nextState: 'q1', writeSymbol: 'B', direction: 'R' },
                    'q0,B': { nextState: 'q_halt', writeSymbol: 'B', direction: 'R' },
                    'q1,1': { nextState: 'q2', writeSymbol: 'B', direction: 'L' },
                    'q1,B': { nextState: 'q_halt', writeSymbol: 'B', direction: 'R' },
                    'q2,B': { nextState: 'q3', writeSymbol: '1', direction: 'R' },
                    'q3,B': { nextState: 'q1', writeSymbol: 'B', direction: 'R' },
                    'q3,1': { nextState: 'q1', writeSymbol: '1', direction: 'R' }
                }
            },
            'string-doubler': {
                name: 'String Doubler (aa#aa)',
                tape: ['a', 'a', '#', 'B'],
                initialState: 'q0',
                haltingStates: ['q_halt'],
                transitions: {
                    'q0,a': { nextState: 'q1', writeSymbol: 'X', direction: 'R' },
                    'q0,X': { nextState: 'q0', writeSymbol: 'X', direction: 'R' },
                    'q0,#': { nextState: 'q4', writeSymbol: '#', direction: 'L' },
                    'q0,B': { nextState: 'q_halt', writeSymbol: 'B', direction: 'R' },
                    'q1,a': { nextState: 'q1', writeSymbol: 'a', direction: 'R' },
                    'q1,X': { nextState: 'q1', writeSymbol: 'X', direction: 'R' },
                    'q1,#': { nextState: 'q2', writeSymbol: '#', direction: 'R' },
                    'q2,a': { nextState: 'q2', writeSymbol: 'a', direction: 'R' },
                    'q2,X': { nextState: 'q2', writeSymbol: 'X', direction: 'R' },
                    'q2,B': { nextState: 'q3', writeSymbol: 'a', direction: 'L' },
                    'q3,a': { nextState: 'q3', writeSymbol: 'a', direction: 'L' },
                    'q3,#': { nextState: 'q3', writeSymbol: '#', direction: 'L' },
                    'q3,X': { nextState: 'q3', writeSymbol: 'X', direction: 'L' },
                    'q3,B': { nextState: 'q0', writeSymbol: 'B', direction: 'R' },
                    'q4,X': { nextState: 'q4', writeSymbol: 'a', direction: 'L' },
                    'q4,a': { nextState: 'q4', writeSymbol: 'a', direction: 'L' },
                    'q4,B': { nextState: 'q_halt', writeSymbol: 'B', direction: 'R' }
                }
            }
        };
    }

    // Logging
    addLogEntry(entry) {
        const logEntry = document.createElement('div');
        logEntry.className = 'log-entry';
        logEntry.innerHTML = `<span class="log-time">[${entry.timestamp}]</span> ${entry.message}`;
        this.executionLog.appendChild(logEntry);
        this.executionLog.scrollTop = this.executionLog.scrollHeight;
    }

    clearLog() {
        this.executionLog.innerHTML = '<div class="log-entry"><span class="log-time">[Start]</span> Machine initialized and ready.</div>';
    }
}


// ==================== Initialization ====================

// Initialize on DOM ready
document.addEventListener('DOMContentLoaded', () => {
    // Create Turing Machine instance
    const machine = new TuringMachine({
        tape: ['1', '0', '1', 'B'],
        currentState: 'q0',
        haltingStates: ['q_halt']
    });

    // Create renderer
    const renderer = new TapeRenderer('tape-canvas');

    // Create UI controller
    const ui = new UIController(machine, renderer);

    // Initial render
    renderer.render(machine.tape, machine.headPosition, machine.currentState, false);

    // Make available globally for debugging
    window.tm = machine;
    window.tmRenderer = renderer;
    window.tmUI = ui;
    
    console.log('🧮 Turing Machine Explorer initialized!');
    console.log('Access via: window.tm, window.tmRenderer, window.tmUI');
});
