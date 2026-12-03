const fs = require('node:fs');
const path = require('node:path');

// A path through (block index, position) either skips an empty cell
// or places a whole block and its required trailing separator.
function inspect(values, runs) {
  const n = values.length, stride = n + 1, end = runs.length * stride + n;
  const blocked = new Int16Array(stride);
  for (let i = 0; i < n; i++) blocked[i+1] = blocked[i] + (values[i] === 1);
  const back = new Uint8Array(end+1), jump = new Int32Array(end+1);
  back[end] = 1;
  for (let j = runs.length; j >= 0; j--) {
    for (let p = n-1; p >= 0; p--) {
      const s = j*stride+p, q = p + runs[j], gap = j+1 < runs.length;
      if (values[p] !== 2) back[s] = back[s+1];
      if (q <= n && blocked[p] === blocked[q] && (!gap || (q < n && values[q] !== 2))) {
        jump[s] = (j+1)*stride+q+Number(gap);
        back[s] |= back[jump[s]];
      }
    }
  }
  if (!back[0]) return null;
  const front = new Uint8Array(end+1), white = new Uint8Array(n);
  const cover = new Int16Array(stride);
  front[0] = 1;
  for (let j = 0; j <= runs.length; j++) for (let p = 0; p < n; p++) {
    const s = j*stride+p, f = front[s];
    if (!f || !back[s]) continue;
    if (values[p] !== 2 && back[s+1]) {
      front[s+1] = 1;
      white[p] = 1;
    }
    const t = jump[s];
    if (t && back[t]) {
      const q = p+runs[j];
      front[t] = 1;
      cover[p]++; cover[q]--;
      if (j+1 < runs.length) white[q] = 1;
    }
  }
  let active = 0;
  for (let p = 0; p < n; p++) {
    active += cover[p];
    values[p] = !active ? 1 : !white[p] ? 2 : 0;
  }
  return true;
}

function solve(text) {
  const [size,...clues] = text.trim().split(/\r?\n/).map(x=>x.trim().split(/\s+/).map(Number));
  const [w,h] = size, area = w*h;
  const lines = clues.map((_,k)=>Array.from({length:k<h?w:h},(_,p)=>k<h?k*w+p:p*w+k-h));
  const runs = clues.map(a=>a.filter(Boolean));
  let visits = 0;
  // Cache line deductions independently of guesses in other rows and columns.
  const cache = lines.map(()=>new Map());
  const limit = 455000;
  function propagate(board, initial) {
    const queue = initial.slice(), queued = new Uint8Array(lines.length);
    for (const k of queue) queued[k]=1;
    for (let i=0;i<queue.length;i++) {
      if (++visits > limit) return false;
      const k=queue[i], line=lines[k];
      queued[k]=0;
      const vals=line.map(c=>board[c]);
      const key=String.fromCharCode(...vals);
      let deduced=cache[k].get(key);
      if (deduced===undefined) {
        deduced=inspect(vals,runs[k]) ? Uint8Array.from(vals) : null;
        if (cache[k].size>=128) cache[k].clear();
        cache[k].set(key,deduced);
      }
      if (!deduced) return false;
      for (let p=0;p<line.length;p++) {
        const c=line[p];
        if (board[c] || !deduced[p]) continue;
        board[c]=deduced[p];
        const cross=k<h ? h+c%w : Math.floor(c/w);
        if (!queued[cross]) { queued[cross]=1; queue.push(cross); }
      }
    }
    return true;
  }

  function search(board) {
    while (visits < limit) {
      const buckets=[[],[],[],[],[]];
      let unknown=0;
      for (let c=0;c<area;c++) if (!board[c]) {
        const x=c%w;
        const neighbors=Number(x===0 || !!board[c-1])+Number(x===w-1 || !!board[c+1])
                      + Number(c<w || !!board[c-w])+Number(c>=area-w || !!board[c+w]);
        buckets[neighbors].push(c);
        unknown++;
      }
      if (!unknown) return board;
      let best=-1, branches=null, forced=false;
      const order=buckets.reverse().flat();
      // Probe both colours. A contradiction fixes the other colour. Otherwise
      // keep the split with the strongest deductions on its weaker branch.
      for (const c of order.slice(0,32)) {
        const children=[], gains=[];
        for (const color of [1,2]) {
          const child=board.slice();
          child[c]=color;
          if (propagate(child,[Math.floor(c/w),h+c%w])) {
            children.push(child);
            let remaining=0;
            for (const value of child) if (!value) remaining++;
            if (!remaining) return child;
            gains.push(unknown-remaining);
          }
          if (visits>=limit) return null;
        }
        if (!children.length) return null;
        if (children.length===1) { board=children[0]; forced=true; break; }
        const score=(1+gains[0])*(1+gains[1]);
        if (score>best) {
          best=score;
          branches=gains[0]>=gains[1] ? children : children.reverse();
        }
      }
      if (forced) continue;
      for (const child of branches) {
        const result=search(child);
        if (result) return result;
      }
      return null;
    }
    return null;
  }
  const empty=new Uint8Array(area);
  const board=(propagate(empty,lines.map((_,k)=>k)) && search(empty)) || new Uint8Array(area);
  return Array.from({length:h},(_,r)=>Array.from(board.subarray(r*w,(r+1)*w),v=>v===2?'#':'.').join('')).join('\n')+'\n';
}
const input=process.argv[2] || '/input', output=process.argv[3] || '/output';
for (const id of fs.readdirSync(input).sort().filter(x=>/^i\d+$/.test(x))) {
  const answer=solve(fs.readFileSync(path.join(input,id,'puzzle.txt'),'utf8'));
  fs.mkdirSync(path.join(output,id),{recursive:true});
  fs.writeFileSync(path.join(output,id,'solution.txt'),answer);
}
