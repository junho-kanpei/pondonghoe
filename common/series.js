// 둘이 하는 게임의 3판 2선승 전적 (화면 없이 시험 가능). 두 휴대폰이 같은 결과를 받아 각자 셈. 비긴 판은 안 셈
export const NEED = 2;
export class Series {
  constructor() { this.reset(); }
  reset() { this.set = [0, 0]; this.wins = [0, 0]; } // set: 이번 3판 2선승, wins: 만난 뒤 전부
  get decided() { return Math.max(...this.set) >= NEED; }
  // 새 판을 시작할 때: 승부가 났으면 새 3판 2선승
  next() { if (this.decided) this.set = [0, 0]; }
  add(winner) { if (winner === 0 || winner === 1) { this.set[winner]++; this.wins[winner]++; } }
  score(me, list = this.set) { return `${list[me]} : ${list[1 - me]}`; }
  total(me) { return `지금까지 ${this.score(me, this.wins)}`; }
  // 결과 화면의 한 줄
  after(me) {
    const [a, b] = [this.set[me], this.set[1 - me]], s = this.score(me);
    if (this.decided) return a > b ? `${s}, 3판 2선승 우승!` : `${s}, 친구가 3판 2선승 우승`;
    return a && b ? `${s}, 다음 판이 결승!` : a ? `${s}, 한 판만 더 이기면 우승!` : b ? `${s}, 다음 판 이기면 동점!` : '먼저 두 판 이기면 우승!';
  }
  // 판을 시작할 때의 한 줄
  before(me) { const [a, b] = [this.set[me], this.set[1 - me]]; return a && b ? `${this.score(me)}, 결승전!` : a || b ? `지금 ${this.score(me)}` : '두 판 먼저 이기면 우승'; }
  button(lost) { return !this.decided && this.set[0] && this.set[1] ? '결승전 하기' : lost ? '복수하기' : '한 판 더'; }
}
