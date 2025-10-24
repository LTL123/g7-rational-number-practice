// 有理数乘法专项练习（80题）——生成与交互

// 1) 生成器：固定种子，保证每次相同
function createPRNG(seed) {
  let s = seed >>> 0;
  return function rand() {
    // 32-bit LCG: Numerical Recipes
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 0x100000000; // [0,1)
  };
}
const rand = createPRNG(20251024);

// 2) 可选因子池（含整数与常见分数/小数）
const pool = [
  -10, -9, -8, -7, -6, -5, -4, -3, -2, -1,
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10,
  0.5, -0.5, 1.25, -1.25, 0.25, -0.25, 2.5, -2.5,
  0.125, -0.125, 0.2, -0.2, 0.02, -0.02
];

function pick() {
  return pool[Math.floor(rand() * pool.length)];
}

function maybeAbs(x, enable) {
  return enable ? Math.abs(x) : x;
}

// 3) 题目生成策略：
// - 1–30：2因子乘法
// - 31–60：3因子乘法（含一个可能绝对值）
// - 61–80：4因子乘法（含一个可能绝对值，且尽量避免全为整数重复）
// - 保证每题非空且数值有限；允许结果为0（训练符号/零因子）

function genExpression(factors, absIndex) {
  // 组装表达式字符串，用 ×；负数和小数加括号，美观
  return factors.map((v, i) => {
    const isAbs = absIndex === i;
    const shown = isAbs ? Math.abs(v) : v;
    const needsParen = typeof shown === 'number' && (shown < 0 || (shown > 0 && shown < 1 && shown !== 0));
    const numStr = Number.isInteger(shown) ? String(shown) : String(shown).replace(/^(\-?\d+\.\d*?)0+$/,'$1').replace(/\.$/,'');
    const wrapped = needsParen ? `(${numStr})` : numStr;
    return isAbs ? `|${wrapped}|` : wrapped;
  }).join(' × ');
}

function genProblem(index) {
  let factors = [];
  let absIndex = -1;

  if (index <= 30) {
    // 两因子
    factors = [pick(), pick()];
    // 约 1/4 概率引入绝对值
    if (rand() < 0.25) absIndex = Math.floor(rand() * factors.length);
  } else if (index <= 60) {
    // 三因子
    factors = [pick(), pick(), pick()];
    if (rand() < 0.4) absIndex = Math.floor(rand() * factors.length);
  } else {
    // 四因子
    factors = [pick(), pick(), pick(), pick()];
    if (rand() < 0.5) absIndex = Math.floor(rand() * factors.length);
  }

  const displayFactors = factors.slice();
  if (absIndex >= 0) displayFactors[absIndex] = Math.abs(displayFactors[absIndex]);

  const exprText = genExpression(factors, absIndex);
  const answer = displayFactors.reduce((p, c) => p * c, 1);

  // 统一数值格式（最多 6 位小数，避免浮点误差）
  const normalized = Math.round(answer * 1e6) / 1e6;

  return {
    id: index,
    exprText,
    // 保留原始用于判分
    calc: () => normalized,
  };
}

// 4) 生成 80 题
const problems = Array.from({ length: 80 }, (_, i) => genProblem(i + 1));

// 5) 解析输入：支持整数/小数，或分数（如 -3/4, 5/2）
function parseAnswerInput(str) {
  if (!str) return null;
  const s = str.trim();
  // 分数形式
  if (/^[-+]?\d+\s*\/\s*\d+$/.test(s)) {
    const [a, b] = s.split('/').map(t => Number(t.trim()));
    if (b === 0) return null; // 避免分母为0
    return a / b;
  }
  // 纯数字
  const num = Number(s);
  if (Number.isFinite(num)) return num;
  return null;
}

// 6) 渲染
const root = document.getElementById('problems');
const scoreEl = document.getElementById('score');
const toggleAllBtn = document.getElementById('toggle-all-answers');
const checkAllBtn = document.getElementById('check-all');

let showAllAnswers = false;
let correctCount = 0;

function render() {
  root.innerHTML = '';
  correctCount = 0;

  problems.forEach(p => {
    const row = document.createElement('div');
    row.className = 'problem';

    const left = document.createElement('div');
    left.className = 'expr';
    left.textContent = `${p.id}.  ${p.exprText}`;

    const right = document.createElement('div');
    right.className = 'right';

    const input = document.createElement('input');
    input.type = 'text';
    input.placeholder = '输入答案或分数';
    input.className = 'input';
    input.setAttribute('inputmode', 'decimal');

    const feedback = document.createElement('span');
    feedback.className = 'feedback';

    const answerSpan = document.createElement('span');
    answerSpan.className = 'answer';
    answerSpan.textContent = `答案：${p.calc()}`;
    if (showAllAnswers) answerSpan.classList.add('visible');

    const showBtn = document.createElement('button');
    showBtn.className = 'btn';
    showBtn.textContent = '查看答案';
    showBtn.addEventListener('click', () => {
      answerSpan.classList.toggle('visible');
    });

    const checkBtn = document.createElement('button');
    checkBtn.className = 'btn btn-primary';
    checkBtn.textContent = '判题';
    checkBtn.addEventListener('click', () => {
      const val = parseAnswerInput(input.value);
      if (val == null) {
        feedback.textContent = '请输入有效数值';
        feedback.className = 'feedback err';
        return;
      }
      const correct = p.calc();
      const diff = Math.abs(val - correct);
      if (diff <= 1e-6) {
        feedback.textContent = '√ 正确';
        feedback.className = 'feedback ok';
      } else {
        feedback.textContent = '× 错误';
        feedback.className = 'feedback err';
      }
      updateScore();
    });

    right.appendChild(input);
    right.appendChild(checkBtn);
    right.appendChild(showBtn);
    right.appendChild(answerSpan);
    right.appendChild(feedback);

    row.appendChild(left);
    row.appendChild(right);
    root.appendChild(row);
  });

  updateScore();
}

function updateScore() {
  // 统计当前标记为正确的数量
  const oks = Array.from(document.querySelectorAll('.feedback.ok')).length;
  correctCount = oks;
  scoreEl.textContent = `正确：${correctCount} / 80`;
}

// 7) 全部答案显示/隐藏、全部批改（按当前输入）

toggleAllBtn.addEventListener('click', () => {
  showAllAnswers = !showAllAnswers;
  toggleAllBtn.textContent = showAllAnswers ? '隐藏全部答案' : '显示全部答案';
  document.querySelectorAll('.answer').forEach(el => {
    if (showAllAnswers) el.classList.add('visible');
    else el.classList.remove('visible');
  });
});

checkAllBtn.addEventListener('click', () => {
  const rows = Array.from(document.querySelectorAll('.problem'));
  rows.forEach(row => {
    const input = row.querySelector('.input');
    const feedback = row.querySelector('.feedback');
    const text = row.querySelector('.expr').textContent;
    // 从文本中取题号（左侧），匹配对应题
    const m = text.match(/^(\d+)\./);
    if (!m) return;
    const id = Number(m[1]);
    const prob = problems[id - 1];
    const val = parseAnswerInput(input.value);
    if (val == null) {
      feedback.textContent = '请输入有效数值';
      feedback.className = 'feedback err';
      return;
    }
    const correct = prob.calc();
    const diff = Math.abs(val - correct);
    if (diff <= 1e-6) {
      feedback.textContent = '√ 正确';
      feedback.className = 'feedback ok';
    } else {
      feedback.textContent = '× 错误';
      feedback.className = 'feedback err';
    }
  });
  updateScore();
});

// 初始化渲染
render();