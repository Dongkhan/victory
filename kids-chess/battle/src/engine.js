// Chess rules and kid-level AI, copied unchanged from kids-chess/prototype/v0.2.html (perft verified).
const FILES='abcdefgh';
const rand = a => a[Math.floor(Math.random()*a.length)];
const inb = (r,c)=> r>=0&&r<8&&c>=0&&c<8;
const cloneBoard = b => b.map(row=>row.map(p=>p?{t:p.t,col:p.col}:null));
const sqName = (r,c)=> FILES[c]+(8-r);

/* ---------- 1. 체스 엔진 ---------- */
const DIRS={
  b:[[-1,-1],[-1,1],[1,-1],[1,1]],
  r:[[-1,0],[1,0],[0,-1],[0,1]],
  q:[[-1,-1],[-1,1],[1,-1],[1,1],[-1,0],[1,0],[0,-1],[0,1]],
  n:[[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]],
  k:[[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]]
};

function startState(){ return parseFEN('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'); }

function parseFEN(fen){
  const parts=fen.trim().split(/\s+/);
  const board=Array.from({length:8},()=>Array(8).fill(null));
  const rows=parts[0].split('/');
  for(let r=0;r<8;r++){
    let c=0;
    for(const ch of rows[r]){
      if(/\d/.test(ch)) c+=+ch;
      else{ board[r][c]={t:ch.toLowerCase(),col:ch===ch.toUpperCase()?'w':'b'}; c++; }
    }
  }
  const turn=(parts[1]==='b')?'b':'w';
  const cast=parts[2]||'-';
  const castling={wK:cast.includes('K'),wQ:cast.includes('Q'),bK:cast.includes('k'),bQ:cast.includes('q')};
  let ep=null;
  if(parts[3]&&parts[3]!=='-'){ ep={r:8-(+parts[3][1]),c:FILES.indexOf(parts[3][0])}; }
  const half=parts[4]?(parseInt(parts[4],10)||0):0;
  return {board,turn,castling,ep,half};
}

function isAttacked(board,r,c,by){
  // 폰: by색 폰이 (r,c)를 공격하는가
  const pr = by==='w'? r+1 : r-1;
  for(const dc of [-1,1]){ if(inb(pr,c+dc)){const p=board[pr][c+dc]; if(p&&p.col===by&&p.t==='p')return true;} }
  for(const [dr,dc] of DIRS.n){const nr=r+dr,nc=c+dc; if(inb(nr,nc)){const p=board[nr][nc]; if(p&&p.col===by&&p.t==='n')return true;}}
  for(const [dr,dc] of DIRS.k){const nr=r+dr,nc=c+dc; if(inb(nr,nc)){const p=board[nr][nc]; if(p&&p.col===by&&p.t==='k')return true;}}
  for(const [dr,dc] of DIRS.b){let nr=r+dr,nc=c+dc; while(inb(nr,nc)){const p=board[nr][nc]; if(p){if(p.col===by&&(p.t==='b'||p.t==='q'))return true;break;} nr+=dr;nc+=dc;}}
  for(const [dr,dc] of DIRS.r){let nr=r+dr,nc=c+dc; while(inb(nr,nc)){const p=board[nr][nc]; if(p){if(p.col===by&&(p.t==='r'||p.t==='q'))return true;break;} nr+=dr;nc+=dc;}}
  return false;
}
function findKing(board,col){ for(let r=0;r<8;r++)for(let c=0;c<8;c++){const p=board[r][c]; if(p&&p.t==='k'&&p.col===col)return {r,c};} return null; }
function inCheck(state,col){ const k=findKing(state.board,col); if(!k)return false; return isAttacked(state.board,k.r,k.c,col==='w'?'b':'w'); }

function addPawn(out,r,c,nr,nc,promoRow,cap){
  if(nr===promoRow){ for(const t of ['q','r','b','n']) out.push({from:[r,c],to:[nr,nc],promotion:t,capture:!!cap}); }
  else out.push({from:[r,c],to:[nr,nc],capture:!!cap});
}
function pseudoMoves(state){
  const {board,turn,ep}=state, opp=turn==='w'?'b':'w', out=[];
  for(let r=0;r<8;r++)for(let c=0;c<8;c++){
    const p=board[r][c]; if(!p||p.col!==turn) continue;
    if(p.t==='p'){
      const dir=turn==='w'?-1:1, start=turn==='w'?6:1, promo=turn==='w'?0:7;
      if(inb(r+dir,c)&&!board[r+dir][c]){
        addPawn(out,r,c,r+dir,c,promo,false);
        if(r===start&&!board[r+2*dir][c]) out.push({from:[r,c],to:[r+2*dir,c],double:true});
      }
      for(const dc of [-1,1]){
        const nr=r+dir,nc=c+dc; if(!inb(nr,nc))continue;
        const t=board[nr][nc];
        if(t&&t.col===opp) addPawn(out,r,c,nr,nc,promo,true);
        else if(ep&&ep.r===nr&&ep.c===nc) out.push({from:[r,c],to:[nr,nc],ep:true,capture:true});
      }
    } else if(p.t==='n'||p.t==='k'){
      for(const [dr,dc] of DIRS[p.t]){const nr=r+dr,nc=c+dc; if(!inb(nr,nc))continue; const t=board[nr][nc]; if(!t||t.col===opp) out.push({from:[r,c],to:[nr,nc],capture:!!t});}
      if(p.t==='k') addCastling(state,out,r,c);
    } else {
      for(const [dr,dc] of DIRS[p.t]){let nr=r+dr,nc=c+dc; while(inb(nr,nc)){const t=board[nr][nc]; if(!t){out.push({from:[r,c],to:[nr,nc]});}else{if(t.col===opp)out.push({from:[r,c],to:[nr,nc],capture:true});break;} nr+=dr;nc+=dc;}}
    }
  }
  return out;
}
function addCastling(state,out,r,c){
  const {board,turn,castling}=state, opp=turn==='w'?'b':'w', row=turn==='w'?7:0;
  if(r!==row||c!==4) return;
  if(isAttacked(board,row,4,opp)) return;            // 체크 중엔 캐슬링 불가
  const canK=turn==='w'?castling.wK:castling.bK, canQ=turn==='w'?castling.wQ:castling.bQ;
  if(canK&&!board[row][5]&&!board[row][6]&&board[row][7]&&board[row][7].t==='r'&&board[row][7].col===turn
     &&!isAttacked(board,row,5,opp)&&!isAttacked(board,row,6,opp)) out.push({from:[row,4],to:[row,6],castle:'K'});
  if(canQ&&!board[row][1]&&!board[row][2]&&!board[row][3]&&board[row][0]&&board[row][0].t==='r'&&board[row][0].col===turn
     &&!isAttacked(board,row,3,opp)&&!isAttacked(board,row,2,opp)) out.push({from:[row,4],to:[row,2],castle:'Q'});
}
function makeMove(state,m){
  const ns={board:cloneBoard(state.board),turn:state.turn==='w'?'b':'w',castling:{...state.castling},ep:null};
  const b=ns.board,[fr,fc]=m.from,[tr,tc]=m.to,p=b[fr][fc];
  b[tr][tc]=p; b[fr][fc]=null;
  if(m.ep){ b[state.turn==='w'?tr+1:tr-1][tc]=null; }
  if(m.promotion){ b[tr][tc]={t:m.promotion,col:p.col}; }
  if(m.castle){ if(m.castle==='K'){b[fr][5]=b[fr][7];b[fr][7]=null;} else {b[fr][3]=b[fr][0];b[fr][0]=null;} }
  if(m.double){ ns.ep={r:(fr+tr)/2,c:fc}; }
  if(p.t==='k'){ if(p.col==='w'){ns.castling.wK=ns.castling.wQ=false;} else {ns.castling.bK=ns.castling.bQ=false;} }
  if(fr===7&&fc===0)ns.castling.wQ=false; if(fr===7&&fc===7)ns.castling.wK=false;
  if(fr===0&&fc===0)ns.castling.bQ=false; if(fr===0&&fc===7)ns.castling.bK=false;
  if(tr===7&&tc===0)ns.castling.wQ=false; if(tr===7&&tc===7)ns.castling.wK=false;
  if(tr===0&&tc===0)ns.castling.bQ=false; if(tr===0&&tc===7)ns.castling.bK=false;
  ns.half = (m.capture||m.ep||p.t==='p') ? 0 : ((state.half||0)+1); // 50수 규칙용 반수 시계
  return ns;
}
function legalMoves(state){
  return pseudoMoves(state).filter(m=>{ const ns=makeMove(state,m); ns.turn=state.turn; return !inCheck(ns,state.turn); });
}
function statusOf(state){
  const lm=legalMoves(state), chk=inCheck(state,state.turn);
  if(lm.length===0) return chk?'checkmate':'stalemate';
  return chk?'check':'ongoing';
}
function moveUci(m){ return FILES[m.from[1]]+(8-m.from[0])+FILES[m.to[1]]+(8-m.to[0]); }
// 동형 반복 판정용 위치 키 (말 배치 + 차례 + 캐슬링권 + 앙파상)
function posKey(state){
  let s=''; for(let r=0;r<8;r++)for(let c=0;c<8;c++){const p=state.board[r][c]; s+= p?(p.col==='w'?p.t.toUpperCase():p.t):'.';}
  const ca=state.castling;
  return s+'|'+state.turn+'|'+(ca.wK?'K':'')+(ca.wQ?'Q':'')+(ca.bK?'k':'')+(ca.bQ?'q':'')+'|'+(state.ep?state.ep.r+''+state.ep.c:'-');
}
// 불충분 기물 무승부: K vs K, K+마이너 vs K, 같은색 칸 비숍끼리
function insufficientMaterial(board){
  const pcs=[]; for(let r=0;r<8;r++)for(let c=0;c<8;c++){const p=board[r][c]; if(p&&p.t!=='k')pcs.push({t:p.t,col:p.col,sq:(r+c)%2});}
  if(pcs.some(p=>p.t==='p'||p.t==='r'||p.t==='q')) return false;
  if(pcs.length<=1) return true;                       // K(+마이너) vs K
  if(pcs.every(p=>p.t==='b') && pcs.every(p=>p.sq===pcs[0].sq)) return true; // 모두 같은색 칸 비숍
  return false;
}
// 실제 대국 종료 판정 (퍼즐/레슨이 아닌 대국 전용)
function gameResult(state,posCounts){
  const s=statusOf(state);
  if(s==='checkmate') return {over:true,reason:'checkmate'};
  if(s==='stalemate') return {over:true,reason:'stalemate',draw:true};
  if(insufficientMaterial(state.board)) return {over:true,reason:'material',draw:true};
  if((state.half||0)>=100) return {over:true,reason:'fifty',draw:true};
  if(posCounts && posCounts[posKey(state)]>=3) return {over:true,reason:'repetition',draw:true};
  return {over:false,reason:s};
}

/* ---------- 2. 어린이 난이도 AI ---------- */
const VAL={p:100,n:320,b:330,r:500,q:900,k:20000};
const CENTER=[
 [0,1,2,3,3,2,1,0],[1,3,4,5,5,4,3,1],[2,4,6,7,7,6,4,2],[3,5,7,9,9,7,5,3],
 [3,5,7,9,9,7,5,3],[2,4,6,7,7,6,4,2],[1,3,4,5,5,4,3,1],[0,1,2,3,3,2,1,0]];
function evaluate(state){
  let s=0, pieces=0;
  for(let r=0;r<8;r++)for(let c=0;c<8;c++){const p=state.board[r][c]; if(!p)continue; pieces++;
    let v=VAL[p.t]+(p.t!=='k'?CENTER[r][c]*2:0);
    if(p.t==='n'||p.t==='b'){ if(p.col==='w'&&r===7)v-=12; if(p.col==='b'&&r===0)v-=12; } // 전개 장려
    s += p.col==='w'? v : -v;
  }
  if(pieces>=14){ // 초·중반 킹 안전: 킹이 일찍 중앙에 나오면 감점
    const wk=findKing(state.board,'w'), bk=findKing(state.board,'b');
    if(wk&&wk.r<6) s-=16; if(bk&&bk.r>1) s+=16;
  }
  return state.turn==='w'? s : -s;
}
// 정주 탐색: 탐색 끝에서 잡기 연쇄만 더 봐서 '공짜로 내주는' 블런더를 줄임
function qsearch(state,alpha,beta){
  let stand=evaluate(state);
  if(stand>=beta) return beta;
  if(stand>alpha) alpha=stand;
  const caps=pseudoMoves(state).filter(m=>m.capture);
  caps.sort((a,b)=>(VAL[(state.board[b.to[0]][b.to[1]]||{t:'p'}).t]||0)-(VAL[(state.board[a.to[0]][a.to[1]]||{t:'p'}).t]||0));
  for(const m of caps){
    const ns=makeMove(state,m);
    if(inCheck(ns,state.turn)) continue;       // 자기 킹이 잡히는 비합법수 제외
    const sc=-qsearch(ns,-beta,-alpha);
    if(sc>=beta) return beta;
    if(sc>alpha) alpha=sc;
  }
  return alpha;
}
function search(state,depth,alpha,beta){
  const lm=legalMoves(state);
  if(lm.length===0) return inCheck(state,state.turn)? -100000-depth : 0;
  if(depth===0) return qsearch(state,alpha,beta);
  lm.sort((a,b)=>(b.capture?1:0)-(a.capture?1:0));
  let best=-Infinity;
  for(const m of lm){
    const sc=-search(makeMove(state,m),depth-1,-beta,-alpha);
    if(sc>best)best=sc; if(best>alpha)alpha=best; if(alpha>=beta)break;
  }
  return best;
}
function scoreMoves(state,depth){
  const lm=legalMoves(state), out=[];
  lm.sort((a,b)=>(b.capture?1:0)-(a.capture?1:0));
  for(const m of lm) out.push({m,sc:-search(makeMove(state,m),depth-1,-Infinity,Infinity)});
  out.sort((a,b)=>b.sc-a.sc);
  return out;
}
// 레벨: 1 병아리 / 2 토끼 / 3 여우 / 4 사자 / 5 드래곤
const DEPTH={2:1,3:2,4:2,5:3}, BLUNDER={2:.5,3:.3,4:.12,5:0};
function aiMove(state,level){
  const lm=legalMoves(state); if(!lm.length) return null;
  if(level===1){ // 병아리: 거의 무작위, 가끔만 잡기
    const caps=lm.filter(m=>m.capture);
    if(caps.length&&Math.random()<0.35) return rand(caps);
    return rand(lm);
  }
  const scored=scoreMoves(state,DEPTH[level]||2);
  // 외통수가 보이면 항상 둔다 (정통성)
  const mate=scored.find(s=>s.sc>90000); if(mate) return mate.m;
  if(Math.random()<(BLUNDER[level]||0)){
    const pool=scored.slice(0,Math.max(2,Math.ceil(scored.length/2)));
    return rand(pool).m;
  }
  const top=scored.filter(s=>s.sc>=scored[0].sc-12);
  return rand(top).m;
}

const LEVELS=[
  {id:1,face:'🐤',bg:'#fef9c3',nm:'병아리',ds:'아주 쉬워요. 처음이라면 여기!'},
  {id:2,face:'🐰',bg:'#dcfce7',nm:'토끼',ds:'조금씩 생각해요.'},
  {id:3,face:'🦊',bg:'#ffedd5',nm:'여우',ds:'두 수 앞을 봐요.'},
  {id:4,face:'🦁',bg:'#fee2e2',nm:'사자',ds:'제법 강해요!'},
  {id:5,face:'🐉',bg:'#ede9fe',nm:'드래곤',ds:'정말 강해요. 도전!'},
  {id:0,face:'👭',bg:'#e0f2fe',nm:'친구랑 (2인용)',ds:'한 기기에서 번갈아 둬요.'},
];

export { FILES, rand, inb, cloneBoard, sqName, DIRS, startState, parseFEN, isAttacked, findKing, inCheck, pseudoMoves, makeMove, legalMoves, statusOf, moveUci, posKey, insufficientMaterial, gameResult, VAL, evaluate, search, scoreMoves, aiMove, LEVELS };
