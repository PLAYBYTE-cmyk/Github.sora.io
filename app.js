const libraryView = document.querySelector("#libraryView");
const gameView = document.querySelector("#gameView");
const gameGrid = document.querySelector("#gameGrid");
const gameStage = document.querySelector("#gameStage");
const gameTitle = document.querySelector("#gameTitle");
const searchInput = document.querySelector("#searchInput");
const pauseButton = document.querySelector("#pauseButton");
const fullscreenButton = document.querySelector("#fullscreenButton");
const fullscreenMessage = document.querySelector("#fullscreenMessage");

let currentCleanup = null;
let soundEnabled = true;

document.addEventListener("fullscreenchange", () => {
  const isFullscreen = document.fullscreenElement === gameView;
  fullscreenButton.setAttribute("aria-label", isFullscreen ? "Exit full screen" : "Enter full screen");
  fullscreenButton.title = isFullscreen ? "Exit full screen" : "Enter full screen";
});

fullscreenButton.addEventListener("click", async () => {
  fullscreenMessage.textContent = "";
  if (!document.fullscreenElement && typeof gameView.requestFullscreen !== "function") {
    fullscreenMessage.textContent = "Full screen isn't supported by this browser.";
    return;
  }
  try {
    if (document.fullscreenElement === gameView) await document.exitFullscreen();
    else await gameView.requestFullscreen();
  } catch (error) {
    console.error("Could not change full-screen mode:", error);
    fullscreenMessage.textContent = "Full screen couldn't be started.";
  }
});

function tone(frequency = 440, duration = 0.05) {
  if (!soundEnabled) return;
  try {
    const ctx = tone.ctx || (tone.ctx = new (window.AudioContext || window.webkitAudioContext)());
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0.035, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  } catch (_) {}
}

document.querySelector("#soundButton").addEventListener("click", (event) => {
  soundEnabled = !soundEnabled;
  event.currentTarget.classList.toggle("muted", !soundEnabled);
  event.currentTarget.setAttribute("aria-label", soundEnabled ? "Mute sound" : "Enable sound");
});

document.querySelector("#homeButton").addEventListener("click", showLibrary);
document.querySelector("#backButton").addEventListener("click", showLibrary);

function showLibrary() {
  if (currentCleanup) currentCleanup();
  currentCleanup = null;
  gameView.hidden = true;
  libraryView.hidden = false;
  window.scrollTo({ top: 0, behavior: "smooth" });
}

document.querySelectorAll("button.game-card").forEach((card) => {
  card.addEventListener("click", () => openGame(card.dataset.game, card.dataset.name, card.dataset.url));
});

document.querySelectorAll(".filter").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelector(".filter.active").classList.remove("active");
    button.classList.add("active");
    applyFilters();
  });
});

searchInput.addEventListener("input", applyFilters);

function applyFilters() {
  const category = document.querySelector(".filter.active").dataset.filter;
  const query = searchInput.value.trim().toLowerCase();
  document.queryAll = null;
  document.querySelectorAll(".game-card").forEach((card) => {
    const categoryMatch = category === "all" || card.dataset.category.split(" ").includes(category);
    const searchMatch = !query || card.dataset.name.toLowerCase().includes(query);
    card.classList.toggle("hidden", !(categoryMatch && searchMatch));
  });
}

function openGame(game, name, url) {
  if (currentCleanup) currentCleanup();
  libraryView.hidden = true;
  gameView.hidden = false;
  gameTitle.textContent = name;
  gameStage.innerHTML = "";
  pauseButton.textContent = "Ⅱ";

  if (game === "snake") currentCleanup = startSnake();
  if (game === "memory") currentCleanup = startMemory();
  if (game === "2048") currentCleanup = start2048();
  if (game === "breakout") currentCleanup = startBreakout();
  if (game === "external") currentCleanup = startExternalGame(name, url);
  if (game === "chess") currentCleanup = startChess();
  window.scrollTo({ top: 0 });
}

function startExternalGame(name, url) {
  gameStage.innerHTML = `
    <div class="snake-shell">
      <iframe
        class="external-game-frame"
        src="${url}"
        title="${name}"
        allow="autoplay; fullscreen; gamepad; clipboard-read; clipboard-write"
        allowfullscreen
        referrerpolicy="no-referrer-when-downgrade"
      ></iframe>
      <div class="external-game-fallback">If the game doesn't load, its website may block embedding.</div>
    </div>
  `;
  pauseButton.textContent = "Ⅱ";
  pauseButton.onclick = null;
  return () => { pauseButton.onclick = null; };
}

function startChess() {
  const pieceSymbols = {
    K: "♔", Q: "♕", R: "♖", B: "♗", N: "♘", P: "♙",
    k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟"
  };
  const pieceNames = { K: "king", Q: "queen", R: "rook", B: "bishop", N: "knight", P: "pawn" };
  const initialBoard = [
    ["r","n","b","q","k","b","n","r"],
    ["p","p","p","p","p","p","p","p"],
    [null,null,null,null,null,null,null,null],
    [null,null,null,null,null,null,null,null],
    [null,null,null,null,null,null,null,null],
    [null,null,null,null,null,null,null,null],
    ["P","P","P","P","P","P","P","P"],
    ["R","N","B","Q","K","B","N","R"]
  ];
  const directions = [
    [-1,-1,true],[-1,1,true],[1,-1,true],[1,1,true],
    [-1,0,false],[1,0,false],[0,-1,false],[0,1,false]
  ];
  let state;
  let selected = null;
  let ended = false;

  gameStage.innerHTML = `
    <div class="chess-shell">
      <div class="chess-status" id="chessStatus" aria-live="polite"></div>
      <div class="chess-board" id="chessBoard" role="grid" aria-label="Chess board"></div>
      <button class="game-button" id="chessReset">New game</button>
    </div>
  `;
  pauseButton.onclick = null;

  function newGame() {
    state = {
      board: initialBoard.map((row) => [...row]),
      turn: "w",
      castling: { wK:true, wQ:true, bK:true, bQ:true },
      enPassant: null
    };
    selected = null;
    ended = false;
    render();
  }

  function colorOf(piece) {
    if (!piece) return null;
    return piece === piece.toUpperCase() ? "w" : "b";
  }

  function inside(row, col) {
    return row >= 0 && row < 8 && col >= 0 && col < 8;
  }

  function findKing(board, color) {
    const king = color === "w" ? "K" : "k";
    for (let row=0; row<8; row++) {
      for (let col=0; col<8; col++) {
        if (board[row][col] === king) return {row,col};
      }
    }
    return null;
  }

  function squareAttacked(board, row, col, byColor) {
    const pawn = byColor === "w" ? "P" : "p";
    const pawnRow = row + (byColor === "w" ? 1 : -1);
    for (const pawnCol of [col-1,col+1]) {
      if (inside(pawnRow,pawnCol) && board[pawnRow][pawnCol] === pawn) return true;
    }

    const knight = byColor === "w" ? "N" : "n";
    for (const [dr,dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]) {
      const r=row+dr, c=col+dc;
      if (inside(r,c) && board[r][c] === knight) return true;
    }

    const king = byColor === "w" ? "K" : "k";
    for (const [dr,dc] of directions) {
      const r=row+dr, c=col+dc;
      if (inside(r,c) && board[r][c] === king) return true;
      let step=1;
      while (inside(row+dr*step,col+dc*step)) {
        const piece=board[row+dr*step][col+dc*step];
        if (piece) {
          if (colorOf(piece) === byColor) {
            const type=piece.toLowerCase();
            if (step === 1 && type === "k") return true;
            if (dr !== 0 && dc !== 0 && (type === "b" || type === "q")) return true;
            if ((dr === 0 || dc === 0) && (type === "r" || type === "q")) return true;
          }
          break;
        }
        step++;
      }
    }
    return false;
  }

  function inCheck(board, color) {
    const king=findKing(board,color);
    return king ? squareAttacked(board,king.row,king.col,color === "w" ? "b" : "w") : false;
  }

  function pseudoMoves(game, row, col) {
    const board=game.board;
    const piece=board[row][col];
    if (!piece || colorOf(piece) !== game.turn) return [];
    const color=colorOf(piece);
    const type=piece.toLowerCase();
    const moves=[];
    const add=(toRow,toCol,extra={})=>{
      if (!inside(toRow,toCol)) return;
      const target=board[toRow][toCol];
      if (!target || colorOf(target) !== color) moves.push({fromRow:row,fromCol:col,toRow,toCol,...extra});
    };

    if (type === "p") {
      const dir=color === "w" ? -1 : 1;
      const startRow=color === "w" ? 6 : 1;
      if (inside(row+dir,col) && !board[row+dir][col]) {
        add(row+dir,col);
        if (row === startRow && !board[row+2*dir][col]) add(row+2*dir,col);
      }
      for (const dc of [-1,1]) {
        const r=row+dir,c=col+dc;
        if (inside(r,c) && board[r][c] && colorOf(board[r][c]) !== color) add(r,c);
        else if (game.enPassant && game.enPassant.row === r && game.enPassant.col === c) add(r,c,{enPassant:true});
      }
    } else if (type === "n") {
      for (const [dr,dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]) add(row+dr,col+dc);
    } else if (type === "k") {
      for (const [dr,dc] of directions) add(row+dr,col+dc);
      const homeRow=color === "w" ? 7 : 0;
      const opponent=color === "w" ? "b" : "w";
      if (row === homeRow && col === 4 && !squareAttacked(board,row,col,opponent)) {
        const kingSide=color === "w" ? "wK" : "bK";
        const queenSide=color === "w" ? "wQ" : "bQ";
        const rook=color === "w" ? "R" : "r";
        if (game.castling[kingSide] && board[homeRow][7] === rook && !board[homeRow][5] && !board[homeRow][6] &&
            !squareAttacked(board,homeRow,5,opponent) && !squareAttacked(board,homeRow,6,opponent)) {
          add(homeRow,6,{castle:"king"});
        }
        if (game.castling[queenSide] && board[homeRow][0] === rook && !board[homeRow][1] && !board[homeRow][2] && !board[homeRow][3] &&
            !squareAttacked(board,homeRow,3,opponent) && !squareAttacked(board,homeRow,2,opponent)) {
          add(homeRow,2,{castle:"queen"});
        }
      }
    } else {
      for (const [dr,dc,diagonal] of directions) {
        if (type === "b" && !diagonal) continue;
        if (type === "r" && diagonal) continue;
        for (let step=1;step<8;step++) {
          const r=row+dr*step,c=col+dc*step;
          if (!inside(r,c)) break;
          if (board[r][c]) {
            if (colorOf(board[r][c]) !== color) add(r,c);
            break;
          }
          add(r,c);
        }
      }
    }
    return moves;
  }

  function applyMove(game, move) {
    const next={
      board:game.board.map((row)=>[...row]),
      turn:game.turn === "w" ? "b" : "w",
      castling:{...game.castling},
      enPassant:null
    };
    const piece=next.board[move.fromRow][move.fromCol];
    const captured=next.board[move.toRow][move.toCol];
    next.board[move.fromRow][move.fromCol]=null;
    if (move.enPassant) {
      next.board[move.toRow+(game.turn === "w" ? 1 : -1)][move.toCol]=null;
    }
    next.board[move.toRow][move.toCol]=move.toRow === 0 && piece === "P" ? "Q" :
      move.toRow === 7 && piece === "p" ? "q" : piece;

    if (move.castle) {
      const row=move.fromRow;
      if (move.castle === "king") {
        next.board[row][5]=next.board[row][7];
        next.board[row][7]=null;
      } else {
        next.board[row][3]=next.board[row][0];
        next.board[row][0]=null;
      }
    }

    const clearRookRight=(color,row,col)=>{
      if (color === "w" && row === 7 && col === 0) next.castling.wQ=false;
      if (color === "w" && row === 7 && col === 7) next.castling.wK=false;
      if (color === "b" && row === 0 && col === 0) next.castling.bQ=false;
      if (color === "b" && row === 0 && col === 7) next.castling.bK=false;
    };
    if (piece === "K") next.castling.wK=next.castling.wQ=false;
    if (piece === "k") next.castling.bK=next.castling.bQ=false;
    if (piece === "R" || piece === "r") clearRookRight(colorOf(piece),move.fromRow,move.fromCol);
    if (captured === "R" || captured === "r") clearRookRight(colorOf(captured),move.toRow,move.toCol);
    if (piece.toLowerCase() === "p" && Math.abs(move.toRow-move.fromRow) === 2) {
      next.enPassant={row:(move.toRow+move.fromRow)/2,col:move.fromCol};
    }
    return next;
  }

  function legalMoves(game,row,col) {
    return pseudoMoves(game,row,col).filter((move)=>{
      const next=applyMove(game,move);
      return !inCheck(next.board,game.turn);
    });
  }

  function allLegalMoves(game) {
    const moves=[];
    for (let row=0;row<8;row++) {
      for (let col=0;col<8;col++) {
        if (colorOf(game.board[row][col]) === game.turn) moves.push(...legalMoves(game,row,col));
      }
    }
    return moves;
  }

  function render() {
    const boardElement=document.querySelector("#chessBoard");
    const status=document.querySelector("#chessStatus");
    if (!boardElement || !status) return;
    const check=inCheck(state.board,state.turn);
    const moves=allLegalMoves(state);
    if (!moves.length) {
      ended=true;
      status.textContent=check ? `${state.turn === "w" ? "Black" : "White"} wins by checkmate` : "Draw by stalemate";
    } else {
      ended=false;
      status.textContent=`${state.turn === "w" ? "White" : "Black"} to move${check ? " — Check!" : ""}`;
    }
    const targets=selected ? legalMoves(state,selected.row,selected.col) : [];
    boardElement.innerHTML="";
    for (let row=0;row<8;row++) {
      for (let col=0;col<8;col++) {
        const piece=state.board[row][col];
        const target=targets.find((move)=>move.toRow === row && move.toCol === col);
        const square=document.createElement("button");
        square.type="button";
        square.className=`chess-square ${(row+col)%2 ? "dark" : "light"}${selected && selected.row === row && selected.col === col ? " selected" : ""}${target ? ` legal${piece ? " capture" : ""}` : ""}`;
        square.setAttribute("role","gridcell");
        square.setAttribute("aria-label",`${piece ? `${colorOf(piece) === "w" ? "White" : "Black"} ${pieceNames[piece.toUpperCase()]}` : "Empty square"}, ${String.fromCharCode(97+col)}${8-row}`);
        square.innerHTML=piece ? `<span class="chess-piece ${colorOf(piece) === "w" ? "white" : "black"}">${pieceSymbols[piece]}</span>` : "";
        square.addEventListener("click",()=>selectSquare(row,col));
        boardElement.appendChild(square);
      }
    }
  }

  function selectSquare(row,col) {
    if (ended) return;
    const piece=state.board[row][col];
    if (selected) {
      const move=legalMoves(state,selected.row,selected.col).find((candidate)=>candidate.toRow === row && candidate.toCol === col);
      if (move) {
        state=applyMove(state,move);
        selected=null;
        tone(420);
        render();
        return;
      }
    }
    if (piece && colorOf(piece) === state.turn) selected={row,col};
    else selected=null;
    render();
  }

  document.querySelector("#chessReset").addEventListener("click",newGame);
  newGame();
  return ()=>{ pauseButton.onclick=null; };
}

function startSnake() {
  gameStage.innerHTML = `<div class="snake-shell"><div class="game-score"><span>Score <strong id="snakeScore">0</strong></span><span>Best <strong id="snakeBest">0</strong></span></div><canvas id="snakeCanvas" width="520" height="520"></canvas><button class="game-button" id="snakeStart">Start game</button></div>`;
  const canvas = document.querySelector("#snakeCanvas");
  const ctx = canvas.getContext("2d");
  const size = 20;
  let snake, food, direction, nextDirection, score, timer, paused = false, running = false;
  const bestKey = "playbyte-snake-best";

  function reset() {
    snake = [{x:10,y:10},{x:9,y:10},{x:8,y:10}];
    direction = {x:1,y:0};
    nextDirection = {x:1,y:0};
    score = 0;
    placeFood();
    updateScore();
  }

  function placeFood() {
    do {
      food = {x: Math.floor(Math.random()*size), y: Math.floor(Math.random()*size)};
    } while (snake.some((part) => part.x === food.x && part.y === food.y));
  }

  function updateScore() {
    document.querySelector("#snakeScore").textContent = score;
    document.querySelector("#snakeBest").textContent = Math.max(score, Number(localStorage.getItem(bestKey) || 0));
  }

  function draw() {
    ctx.fillStyle = "#090c12";
    ctx.fillRect(0, 0, 520, 520);
    ctx.strokeStyle = "rgba(255,255,255,.025)";
    ctx.lineWidth = 1;
    for (let i=0;i<=size;i++) {
      ctx.beginPath(); ctx.moveTo(i*26,0); ctx.lineTo(i*26,520); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0,i*26); ctx.lineTo(520,i*26); ctx.stroke();
    }
    ctx.fillStyle = "#ff5d9e";
    ctx.shadowBlur = 14; ctx.shadowColor = "#ff5d9e";
    ctx.beginPath(); ctx.arc(food.x*26+13, food.y*26+13, 7, 0, Math.PI*2); ctx.fill();
    ctx.shadowBlur = 12; ctx.shadowColor = "#8ee85f";
    snake.forEach((part, index) => {
      ctx.fillStyle = index === 0 ? "#b6ef86" : "#8ee85f";
      ctx.beginPath(); ctx.roundRect(part.x*26+3, part.y*26+3, 20,20,5); ctx.fill();
    });
    ctx.shadowBlur = 0;
  }

  function step() {
    if (paused || !running) return;
    direction = nextDirection;
    const head = {x: snake[0].x + direction.x, y: snake[0].y + direction.y};
    if (head.x < 0 || head.y < 0 || head.x >= size || head.y >= size || snake.some((part) => part.x === head.x && part.y === head.y)) {
      endGame();
      return;
    }
    snake.unshift(head);
    if (head.x === food.x && head.y === food.y) {
      score += 10;
      tone(620);
      placeFood();
      updateScore();
    } else {
      snake.pop();
    }
    draw();
  }

  function endGame() {
    running = false;
    clearInterval(timer);
    const best = Math.max(score, Number(localStorage.getItem(bestKey) || 0));
    localStorage.setItem(bestKey, best);
    document.querySelector("#snakeScore").textContent = score;
    document.querySelector("#snakeBest").textContent = best;
    document.querySelector("#snakeStart").textContent = "Play again";
  }

  function start() {
    reset();
    running = true;
    paused = false;
    draw();
    clearInterval(timer);
    timer = setInterval(step, 110);
    document.querySelector("#snakeStart").textContent = "Restart";
  }

  document.querySelector("#snakeStart").addEventListener("click", start);
  reset(); draw();

  const keyHandler = (event) => {
    const map = {ArrowUp:{x:0,y:-1},w:{x:0,y:-1},ArrowDown:{x:0,y:1},s:{x:0,y:1},ArrowLeft:{x:-1,y:0},a:{x:-1,y:0},ArrowRight:{x:1,y:0},d:{x:1,y:0}};
    const next = map[event.key];
    if (next && !(next.x === -direction.x && next.y === -direction.y)) {
      event.preventDefault();
      nextDirection = next;
    }
  };
  window.addEventListener("keydown", keyHandler);

  let touchStart = null;
  canvas.addEventListener("touchstart", (e) => { touchStart = e.touches[0]; }, {passive:true});
  canvas.addEventListener("touchend", (e) => {
    if (!touchStart) return;
    const dx = e.changedTouches[0].clientX-touchStart.clientX;
    const dy = e.changedTouches[0].clientY-touchStart.clientY;
    if (Math.max(Math.abs(dx),Math.abs(dy)) < 20) return;
    const next = Math.abs(dx)>Math.abs(dy) ? (dx>0?{x:1,y:0}:{x:-1,y:0}) : (dy>0?{x:0,y:1}:{x:0,y:-1});
    if (!(next.x === -direction.x && next.y === -direction.y)) nextDirection = next;
  }, {passive:true});

  pauseButton.onclick = () => { if (running) { paused = !paused; pauseButton.textContent = paused ? "▶" : "Ⅱ"; } };

  return () => {
    clearInterval(timer);
    window.removeEventListener("keydown", keyHandler);
    pauseButton.onclick = null;
  };
}

function startMemory() {
  gameStage.innerHTML = `<div class="snake-shell"><div class="game-score"><span>Moves <strong id="memoryMoves">0</strong></span><span>Pairs <strong id="memoryPairs">0 / 8</strong></span></div><div class="memory-board" id="memoryBoard"></div><button class="game-button" id="memoryRestart">Shuffle</button></div>`;
  const symbols = ["◆","●","▲","■","★","✦","☀","♥"];
  let cards = [];
  let open = [];
  let moves = 0;
  let pairs = 0;
  let locked = false;

  function shuffle(items) {
    return [...items].sort(() => Math.random() - 0.5);
  }

  function render() {
    const board = document.querySelector("#memoryBoard");
    board.innerHTML = "";
    cards.forEach((symbol, index) => {
      const button = document.createElement("button");
      button.className = "memory-card";
      button.dataset.index = index;
      button.setAttribute("aria-label", "Hidden card");
      button.addEventListener("click", () => flip(button, index, symbol));
      board.appendChild(button);
    });
  }

  function reset() {
    cards = shuffle([...symbols, ...symbols]);
    open = [];
    moves = 0;
    pairs = 0;
    locked = false;
    document.querySelector("#memoryMoves").textContent = "0";
    document.querySelector("#memoryPairs").textContent = "0 / 8";
    render();
  }

  function flip(button, index, symbol) {
    if (locked || open.some((item) => item.index === index) || button.classList.contains("matched")) return;
    tone(420);
    button.classList.add("revealed");
    button.textContent = symbol;
    open.push({button,index,symbol});
    if (open.length === 2) {
      moves++;
      document.querySelector("#memoryMoves").textContent = moves;
      locked = true;
      if (open[0].symbol === open[1].symbol) {
        setTimeout(() => {
          open.forEach((item) => { item.button.classList.add("matched"); item.button.setAttribute("aria-label", "Matched card"); });
          pairs++;
          document.querySelector("#memoryPairs").textContent = `${pairs} / 8`;
          open = [];
          locked = false;
          tone(760);
          if (pairs === 8) {
            gameStage.querySelector(".snake-shell").insertAdjacentHTML("beforeend", `<div class="game-summary"><h3>All pairs matched!</h3><p>Completed in ${moves} moves.</p></div>`);
          }
        }, 260);
      } else {
        setTimeout(() => {
          open.forEach((item) => { item.button.classList.remove("revealed"); item.button.textContent = ""; });
          open = [];
          locked = false;
        }, 700);
      }
    }
  }

  document.querySelector("#memoryRestart").addEventListener("click", reset);
  reset();
  pauseButton.onclick = null;
  return () => { pauseButton.onclick = null; };
}

function start2048() {
  gameStage.innerHTML = `<div class="snake-shell"><div class="game-score"><span>Score <strong id="twentyScore">0</strong></span><span>Best <strong id="twentyBest">0</strong></span></div><div class="twenty-grid" id="twentyGrid"></div><button class="game-button" id="twentyRestart">New game</button></div>`;
  let grid = Array(16).fill(0);
  let score = 0;
  const bestKey = "playbyte-grid-best";

  function addTile() {
    const empty = grid.map((value,index) => value === 0 ? index : -1).filter((index) => index >= 0);
    if (!empty.length) return;
    grid[empty[Math.floor(Math.random()*empty.length)]] = Math.random() < 0.9 ? 2 : 4;
  }

  function reset() {
    grid = Array(16).fill(0);
    score = 0;
    addTile();
    addTile();
    render();
  }

  function render() {
    document.querySelector("#twentyGrid").innerHTML = grid.map((value) =>
      `<div class="tile" data-value="${value || 0}">${value || ""}</div>`
    ).join("");
    document.querySelector("#twentyScore").textContent = score;
    document.querySelector("#twentyBest").textContent = Math.max(score, Number(localStorage.getItem(bestKey)||0));
  }

  function mergeRow(row) {
    const values = row.filter(Boolean);
    for (let i=0;i<values.length-1;i++) {
      if (values[i] === values[i+1]) {
        values[i] *= 2;
        score += values[i];
        values.splice(i+1,1);
      }
    }
    while (values.length < 4) values.push(0);
    return values;
  }

  function move(direction) {
    const old = grid.join(",");
    const next = Array(16).fill(0);
    for (let line=0; line<4; line++) {
      let row = [];
      if (direction==="left" || direction==="right") {
        row = grid.slice(line*4,line*4+4);
        if (direction==="right") row.reverse();
        row = mergeRow(row);
        if (direction==="right") row.reverse();
        row.forEach((value,column) => next[line*4+column]=value);
      } else {
        for (let rowIndex=0;rowIndex<4;rowIndex++) row.push(grid[rowIndex*4+line]);
        if (direction==="down") row.reverse();
        row = mergeRow(row);
        if (direction==="down") row.reverse();
        row.forEach((value,rowIndex) => next[rowIndex*4+line]=value);
      }
    }
    grid = next;
    if (old !== grid.join(",")) {
      tone(500);
      addTile();
      render();
      localStorage.setItem(bestKey, Math.max(score, Number(localStorage.getItem(bestKey)||0)));
    }
  }

  const keyHandler = (event) => {
    const map = {ArrowLeft:"left",a:"left",ArrowRight:"right",d:"right",ArrowUp:"up",w:"up",ArrowDown:"down",s:"down"};
    if (map[event.key]) { event.preventDefault(); move(map[event.key]); }
  };
  window.addEventListener("keydown", keyHandler);

  let touchStart = null;
  const board = document.querySelector("#twentyGrid");
  board.addEventListener("touchstart",(event)=>{touchStart=event.touches[0];},{passive:true});
  board.addEventListener("touchend",(event)=>{
    if (!touchStart) return;
    const dx=event.changedTouches[0].clientX-touchStart.clientX;
    const dy=event.changedTouches[0].clientY-touchStart.clientY;
    if (Math.max(Math.abs(dx),Math.abs(dy))<20) return;
    move(Math.abs(dx)>Math.abs(dy)?(dx>0?"right":"left"):(dy>0?"down":"up"));
  },{passive:true});

  document.querySelector("#twentyRestart").addEventListener("click", reset);
  reset();
  pauseButton.onclick = null;
  return () => { window.removeEventListener("keydown", keyHandler); pauseButton.onclick = null; };
}

function startBreakout() {
  gameStage.innerHTML = `<div class="breakout-shell"><div class="game-score" style="justify-content:center;margin-bottom:12px"><span>Score <strong id="breakoutScore">0</strong></span></div><canvas id="breakoutCanvas" width="720" height="510"></canvas><button class="game-button" id="breakoutStart" style="display:block;margin:12px auto 0">Start game</button></div>`;
  const canvas = document.querySelector("#breakoutCanvas");
  const ctx = canvas.getContext("2d");
  let paddle, ball, bricks, score, running=false, paused=false, animation;
  const colors = ["#35d7f2","#8b5cf6","#ff5d9e","#f5ca68"];

  function reset() {
    paddle = {x:310,y:480,w:100,h:12};
    ball = {x:360,y:450,vx:4,vy:-5,r:7};
    bricks = [];
    score = 0;
    for (let row=0;row<5;row++) for (let col=0;col<9;col++) bricks.push({x:42+col*72,y:50+row*34,w:64,h:22,alive:true,color:colors[row%colors.length]});
    document.querySelector("#breakoutScore").textContent = "0";
  }

  function draw() {
    ctx.fillStyle="#090c12"; ctx.fillRect(0,0,720,510);
    bricks.forEach((brick)=>{
      if (!brick.alive) return;
      ctx.fillStyle=brick.color; ctx.shadowBlur=10; ctx.shadowColor=brick.color;
      ctx.beginPath(); ctx.roundRect(brick.x,brick.y,brick.w,brick.h,5); ctx.fill();
    });
    ctx.shadowBlur=14; ctx.shadowColor="#ffffff"; ctx.fillStyle="#ffffff";
    ctx.beginPath(); ctx.roundRect(paddle.x,paddle.y,paddle.w,paddle.h,6); ctx.fill();
    ctx.fillStyle="#f5ca68"; ctx.beginPath(); ctx.arc(ball.x,ball.y,ball.r,0,Math.PI*2); ctx.fill();
    ctx.shadowBlur=0;
  }

  function frame() {
    if (!running || paused) { draw(); animation=requestAnimationFrame(frame); return; }
    ball.x+=ball.vx; ball.y+=ball.vy;
    if (ball.x-ball.r<0 || ball.x+ball.r>720) ball.vx*=-1;
    if (ball.y-ball.r<0) ball.vy*=-1;
    if (ball.y>510) { running=false; document.querySelector("#breakoutStart").textContent="Play again"; tone(120,.12); }
    if (ball.y+ball.r>=paddle.y && ball.y-ball.r<=paddle.y+paddle.h && ball.x>=paddle.x && ball.x<=paddle.x+paddle.w) {
      ball.vy=-Math.abs(ball.vy);
      const hit=(ball.x-(paddle.x+paddle.w/2))/(paddle.w/2);
      ball.vx=hit*5;
      tone(420);
    }
    bricks.forEach((brick)=>{
      if (!brick.alive) return;
      if (ball.x>brick.x && ball.x<brick.x+brick.w && ball.y>brick.y && ball.y<brick.y+brick.h) {
        brick.alive=false; ball.vy*=-1; score+=10;
        document.querySelector("#breakoutScore").textContent=score; tone(650);
      }
    });
    if (bricks.every((brick)=>!brick.alive)) {
      running=false; document.querySelector("#breakoutStart").textContent="You win!";
    }
    draw();
    if (running) animation=requestAnimationFrame(frame);
  }

  function start() {
    reset(); running=true; paused=false; draw();
    cancelAnimationFrame(animation);
    frame();
    document.querySelector("#breakoutStart").textContent="Restart";
  }

  const movePaddle=(clientX)=>{
    const rect=canvas.getBoundingClientRect();
    paddle.x=Math.max(0,Math.min(720-paddle.w,(clientX-rect.left)/rect.width*720-paddle.w/2));
  };
  canvas.addEventListener("mousemove",(event)=>movePaddle(event.clientX));
  canvas.addEventListener("touchmove",(event)=>{movePaddle(event.touches[0].clientX);},{passive:true});
  document.querySelector("#breakoutStart").addEventListener("click",start);
  pauseButton.onclick=()=>{if(running){paused=!paused;pauseButton.textContent=paused?"▶":"Ⅱ";}};
  reset(); draw();

  return ()=>{
    running=false;
    cancelAnimationFrame(animation);
    pauseButton.onclick=null;
  };
}
