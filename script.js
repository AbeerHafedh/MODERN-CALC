
    (function() {
     
      let audioCtx = null;
      function playClick() {
        if (!window.soundEnabled) return; 
        try {
          if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
          if (audioCtx.state === 'suspended') audioCtx.resume();
          const osc = audioCtx.createOscillator();
          const gain = audioCtx.createGain();
          osc.type = 'sine';
          osc.frequency.value = 800;
          gain.gain.value = 0.05;
          osc.connect(gain).connect(audioCtx.destination);
          osc.start();
          osc.stop(audioCtx.currentTime + 0.03);
        } catch (e) { /* silent fail */ }
      }

      window.soundEnabled = true;
      document.addEventListener('DOMContentLoaded', () => {
        const themeBtn = document.getElementById('themeSwitcher');
        themeBtn.addEventListener('dblclick', (e) => {
          window.soundEnabled = !window.soundEnabled;
          alert('sound ' + (window.soundEnabled ? 'ON' : 'OFF'));
        });
      });

      let currentInput = '0';          
      let previousInput = '';          
      operator = null;               
      let shouldResetDisplay = false;
      let memory = 0;                
      let lastResult = null;

      let history = JSON.parse(localStorage.getItem('calcHistory')) || [];

      const resultDisplay = document.getElementById('resultDisplay');
      const expressionDiv = document.getElementById('expression');
      const previewDiv = document.getElementById('preview');
      const historyList = document.getElementById('historyList');

      function saveAndRenderHistory() {
        localStorage.setItem('calcHistory', JSON.stringify(history));
        renderHistory();
      }

      function renderHistory() {
        historyList.innerHTML = '';
        if (history.length === 0) {
          historyList.innerHTML = '<li style="opacity:0.7;">No calculations</li>';
          return;
        }
        history.slice().reverse().forEach(entry => {
          const li = document.createElement('li');
          li.textContent = entry;
          historyList.appendChild(li);
        });
      }
      function addHistory(expr, result) {
        const str = `${expr} = ${result}`;
        history.push(str);
        if (history.length > 20) history.shift();
        saveAndRenderHistory();
      }

      document.getElementById('clearHistoryBtn').addEventListener('click', () => {
        history = [];
        saveAndRenderHistory();
      });

      function updateDisplay(value = currentInput, preview = '') {
        resultDisplay.textContent = value.slice(0, 12); // limit length for display
        if (value.length > 12) resultDisplay.textContent = '...' + value.slice(-10);
        else resultDisplay.textContent = value || '0';
        expressionDiv.textContent = previousInput + (operator ? ' ' + operator : '') + (shouldResetDisplay ? '' : ' ' + (currentInput !== '0' ? currentInput : ''));
        previewDiv.textContent = preview ? '≈ ' + preview : '';
      }

      function computePreview() {
        try {
          if (operator && previousInput !== '' && currentInput !== '') {
            const a = parseFloat(previousInput);
            const b = parseFloat(currentInput);
            if (isNaN(a) || isNaN(b)) return '';
            let val;
            if (operator === '+') val = a + b;
            else if (operator === '-') val = a - b;
            else if (operator === '×') val = a * b;
            else if (operator === '÷') {
              if (b === 0) return 'Error (÷0)';
              val = a / b;
            }
            else return '';
            return val.toString().slice(0, 10);
          }
        } catch (e) { return ''; }
        return '';
      }

      function handleNumber(num) {
        if (shouldResetDisplay) {
          currentInput = num;
          shouldResetDisplay = false;
        } else {
          if (currentInput === '0' && num !== '.') currentInput = num;
          else if (num === '.' && currentInput.includes('.')) return;
          else currentInput += num;
        }
        updateDisplay(currentInput, computePreview());
      }

      function handleOperator(op) {
        if (operator && !shouldResetDisplay && previousInput !== '' && currentInput !== '') {
          handleEquals(false); 
        }
        operator = op;
        previousInput = currentInput;
        currentInput = '';
        shouldResetDisplay = false;
        updateDisplay('', computePreview());
      }

      function handleEquals(recordHistory = true) {
        if (!operator || previousInput === '' || currentInput === '') return;
        const a = parseFloat(previousInput);
        const b = parseFloat(currentInput);
        if (isNaN(a) || isNaN(b)) return;
        let result;
        if (operator === '+') result = a + b;
        else if (operator === '-') result = a - b;
        else if (operator === '×') result = a * b;
        else if (operator === '÷') {
          if (b === 0) {
            alert('Cannot divide by zero');
            currentInput = '0'; operator = null; previousInput = ''; updateDisplay('0'); return;
          }
          result = a / b;
        }
        else return;

        const expr = `${previousInput} ${operator} ${currentInput}`;
        const resStr = result.toString();
        if (recordHistory) addHistory(expr, resStr);

        currentInput = resStr;
        operator = null;
        previousInput = '';
        shouldResetDisplay = true;
        updateDisplay(currentInput, '');

        resultDisplay.style.transform = 'scale(1.02)';
        setTimeout(() => resultDisplay.style.transform = '', 120);
      }

      function applyFunction(func) {
        let x = parseFloat(currentInput) || 0;
        let res;
        if (func === 'sqrt') { if (x < 0) { alert('negative sqrt'); return; } res = Math.sqrt(x); }
        else if (func === 'x2') res = x * x;
        else if (func === 'power') {
          if (operator) handleEquals(false);
          operator = '^';
          previousInput = currentInput;
          currentInput = '';
          updateDisplay('', computePreview());
          return;
        }
        else if (func === 'percent') res = x / 100;
        else if (func === 'sin') res = Math.sin(x * (Math.PI/180)); // degree mode
        else if (func === 'cos') res = Math.cos(x * (Math.PI/180));
        else if (func === 'tan') res = Math.tan(x * (Math.PI/180));
        else if (func === '^') { // called from binary power later
          return;
        }
        else return;
        // for unary
        currentInput = res.toString();
        shouldResetDisplay = true;
        updateDisplay(currentInput, '');
      }

      function memoryOp(cmd) {
        const val = parseFloat(currentInput) || 0;
        if (cmd === 'mc') memory = 0;
        else if (cmd === 'mr') { currentInput = memory.toString(); shouldResetDisplay = true; }
        else if (cmd === 'm-plus') memory += val;
        else if (cmd === 'm-minus') memory -= val;
        updateDisplay(currentInput, computePreview());
      }

      function clearAll() {
        currentInput = '0';
        previousInput = '';
        operator = null;
        shouldResetDisplay = false;
        updateDisplay('0', '');
      }

      function backspace() {
        if (currentInput.length > 1) currentInput = currentInput.slice(0, -1);
        else currentInput = '0';
        updateDisplay(currentInput, computePreview());
      }

      document.addEventListener('keydown', (e) => {
        const key = e.key;
        if (key >= '0' && key <= '9') handleNumber(key);
        else if (key === '.') handleNumber('.');
        else if (key === '+' || key === '-') handleOperator(key === '+' ? '+' : '-');
        else if (key === '*') handleOperator('×');
        else if (key === '/') { e.preventDefault(); handleOperator('÷'); }
        else if (key === 'Enter' || key === '=') { e.preventDefault(); handleEquals(); }
        else if (key === 'Backspace') backspace();
        else if (key === 'Escape') clearAll();
        else if (key === '%') applyFunction('percent');
        else return;
        playClick();
      });

      document.querySelectorAll('.btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
          playClick();
          const val = btn.dataset.value;
          const action = btn.dataset.action;
          if (val !== undefined) handleNumber(val);
          else if (action) {
            switch(action) {
              case 'add': handleOperator('+'); break;
              case 'subtract': handleOperator('-'); break;
              case 'multiply': handleOperator('×'); break;
              case 'divide': handleOperator('÷'); break;
              case 'equals': handleEquals(); break;
              case 'clear': clearAll(); break;
              case 'backspace': backspace(); break;
              case 'sqrt': applyFunction('sqrt'); break;
              case 'x2': applyFunction('x2'); break;
              case 'power': handleOperator('^'); break; // binary
              case 'percent': applyFunction('percent'); break;
              case 'sin': applyFunction('sin'); break;
              case 'cos': applyFunction('cos'); break;
              case 'tan': applyFunction('tan'); break;
              case 'mc': case 'mr': case 'm-plus': case 'm-minus': memoryOp(action); break;
              default: break;
            }
          }
          if (operator === '^' && action !== 'power' && action !== 'equals' && !val) {} // later
        });
      });

      const originalEquals = handleEquals;
      handleEquals = function(record = true) {
        if (operator === '^') {
          const a = parseFloat(previousInput) || 0;
          const b = parseFloat(currentInput) || 0;
          const res = Math.pow(a, b);
          currentInput = res.toString();
          if (record) addHistory(`${a} ^ ${b}`, res);
          operator = null; previousInput = ''; shouldResetDisplay = true;
          updateDisplay(currentInput, '');
          return;
        }
        originalEquals(record);
      }.bind(this);

      handleEquals = handleEquals.bind(this);

      window.handleEquals = handleEquals;

      const oldHandleEquals = handleEquals;
      handleEquals = function(record) { oldHandleEquals(record); };

     
      const originalHandleOperator = handleOperator;
      handleOperator = function(op) {
        if (operator && !shouldResetDisplay && previousInput !== '' && currentInput !== '') {
          handleEquals(false);
        }
        operator = op;
        previousInput = currentInput;
        currentInput = '';
        shouldResetDisplay = false;
        updateDisplay('', computePreview());
      };
      window.handleOperator = handleOperator;


      const oldPreview = computePreview;
      computePreview = function() {
        if (operator === '^' && previousInput && currentInput) {
          const a = parseFloat(previousInput), b = parseFloat(currentInput);
          if (!isNaN(a) && !isNaN(b)) return Math.pow(a, b).toString().slice(0, 10);
        }
        return oldPreview();
      };
      window.computePreview = computePreview;

      document.getElementById('themeSwitcher').addEventListener('click', () => {
        document.body.classList.toggle('dark');
        playClick();
      });

      renderHistory();

      document.getElementById('equalBtn').addEventListener('click', () => {
        resultDisplay.style.animation = 'pop 0.2s';
        setTimeout(() => resultDisplay.style.animation = '', 200);
      });
      const styleSheet = document.createElement("style");
      styleSheet.innerText = `@keyframes pop { 0% { transform: scale(1); } 50% { transform: scale(1.08); } 100% { transform: scale(1); }}`;
      document.head.appendChild(styleSheet);
    })();
