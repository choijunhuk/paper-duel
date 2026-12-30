// 종이, 접힌 것, 도구, 적의 표. 규칙은 combat.js, 화면은 game.js에 있다
export const COLORS = { r: "빨강", b: "파랑", g: "초록", y: "노랑", n: "헌 종이" };
/** 겉색과 종이 장수(두 장, 세 장, 네 장부터)로 무엇이 되는지 정해진다 */
export const FORMS = {
  r: [["star", "표창"], ["fox", "여우"], ["dragon", "용"]],
  b: [["boat", "배"], ["helmet", "투구"], ["whale", "고래"]],
  g: [["frog", "개구리"], ["butterfly", "나비"], ["lotus", "연꽃"]],
  y: [["plane", "비행기"], ["crane", "학"], ["phoenix", "봉황"]],
  n: [["ball", "종이 뭉치"], ["ball", "종이 뭉치"], ["ball", "종이 뭉치"]],
};
export const POWER = { r: [6, 12, 22], b: [7, 13, 21], g: [4, 7, 12], y: [6, 11, 15], n: [0, 0, 0] };
export const PATTERNS = {
  gold: { name: "금박", text: "힘 +3" }, tough: { name: "한지", text: "버팀 +2" }, thin: { name: "습자지", text: "접는 데 손이 들지 않음" }, rainbow: { name: "색동", text: "어느 색과도 이어짐" },
  wave: { name: "물결", text: "움직일 때마다 막기 +3" }, star: { name: "별무늬", text: "접을 때 한 장 뽑음" }, spark: { name: "불꽃", text: "찢어질 때 한 번 더 움직임" }, thorn: { name: "가시", text: "움직일 때마다 모두에게 피해 2" },
};
export const TOOLS = {
  glue: { name: "풀", text: "처음 끊긴 이음 하나를 이어 준다" }, ruler: { name: "자", text: "턴마다 손 없이 자리를 한 번 더 바꾼다" }, scissors: { name: "가위", text: "턴마다 처음 버린 종이 대신 한 장 뽑는다" }, ink: { name: "먹", text: "맨 왼쪽 것의 힘 +4" },
  press: { name: "책갈피", text: "새로 뽑은 종이의 버팀 +1" }, folder: { name: "뼈칼", text: "턴마다 첫 접기에 손이 들지 않는다" }, lamp: { name: "긴 심지", text: "최대 체력 +12, 지금 체력도 +12" }, blotter: { name: "압지", text: "종이가 젖지 않는다" },
  candle: { name: "초", text: "불붙은 것의 힘이 두 배가 된다" }, thread: { name: "실", text: "이음 하나마다 막기 +2" }, clip: { name: "집게", text: "마지막 것의 버팀이 줄지 않는다" }, awl: { name: "송곳", text: "막기를 뚫고 때린다" },
  weight: { name: "문진", text: "바람에 줄이 흐트러지지 않는다" }, brush: { name: "붓", text: "펼칠 때마다 막기 +4" }, box: { name: "종이함", text: "싸움을 시작할 때 두 장 더 뽑는다" }, stamp: { name: "도장", text: "세 장 이상으로 접을 때마다 적 모두에게 피해 5" },
  basket: { name: "휴지통", text: "찢어질 때마다 체력 1 회복" }, compass: { name: "컴퍼스", text: "넷 이상 이어지면 마지막 것이 한 번 더 움직인다" },
  loop: { name: "고리", text: "맨 오른쪽 것의 속색이 맨 왼쪽 것의 겉색과 같으면 그 둘도 이어진다" }, eraser: { name: "지우개", text: "턴마다 처음 펼칠 때 손이 하나 돌아온다" }, recycle: { name: "재생함", text: "찢어질 때 맨 속의 종이는 버린 종이로 돌아간다" },
  shred: { name: "파쇄기", text: "찢어질 때 장수마다 적 모두에게 피해 9. 종이의 버팀 -1", only: true }, layer: { name: "겹자", text: "접힌 것을 다시 접을 때마다 힘 +2", only: true },
};
/** 시작 묶음. 두 번째 판부터 고른다 */
export const STARTS = [
  { id: "plain", name: "색종이 묶음", deck: "rrrrbbbbgggyyy", coin: 40, tool: null, show: ["crane", "ywrb"], text: "네 색을 고르게 가지고 시작한다. 동전이 넉넉하다" },
  { id: "shred", name: "파쇄 묶음", deck: "rrrrbbbbggggyy", coin: 10, tool: "shred", show: ["star", "rkwk"], text: "빨리 찢어지는 대신, 찢어질 때마다 터진다" },
  { id: "layer", name: "겹겹 묶음", deck: "rrrrbbbggggyyy", coin: 10, tool: "layer", show: ["lotus", "grby"], text: "접힌 것을 또 접을수록 세진다" },
];
// 적이 할 일: hit [피해, 번], fire/wet/crush [칸 수, 세기], wind, junk [장], guard [막기], rage [힘], heal [회복]
// rip [칸 수] 겉장을 찢는다, flip [칸 수] 안팎을 뒤집는다, glue [칸 수] 오른쪽 것과 붙여 버린다
const X = (n) => ["rip", n], V = (n) => ["flip", n], U = (n) => ["glue", n], H = (n, k = 1) => ["hit", n, k], F = (n) => ["fire", n], W = (n) => ["wet", n], C = (n, k = 1) => ["crush", n, k], J = (n) => ["junk", n], G = (n) => ["guard", n], R = (n) => ["rage", n], WIND = ["wind"], L = (n) => ["heal", n];
export const FOES = {
  mouse: { name: "종이쥐", hp: [36, 43], script: [[H(5)], [C(1), H(3)], [H(6)]] },
  snail: { name: "달팽이", hp: [66, 74], script: [[U(1), H(4)], [H(7)], [G(8), H(4)]] },
  moth: { name: "불나방", hp: [59, 70], script: [[F(1), H(3)], [H(3, 2)], [H(7)]] },
  pinwheel: { name: "바람개비", hp: [70, 80], script: [[WIND, H(4)], [H(8)], [R(1), H(4)]] },
  scissorbug: { name: "가위벌레", hp: [128, 140], patch: true, script: [[X(1), H(6)], [H(12)], [G(8), X(2)], [H(6, 2)]] },
  crow: { name: "까마귀", hp: [190, 190], boss: true, patch: true, script: [[WIND, H(6)], [H(5, 2)], [X(1), G(8)], [H(12)], [R(1), V(2)]] },
  snake: { name: "종이뱀", hp: [102, 116], script: [[H(3, 3)], [V(2), H(5)], [H(10)]] },
  lantern: { name: "불등", hp: [92, 106], script: [[F(2)], [H(10)], [F(1), H(6)]] },
  octopus: { name: "먹물 문어", hp: [122, 136], script: [[W(2), U(1), H(5)], [H(4, 3)], [G(10), W(1)]] },
  wolf: { name: "늑대", hp: [70, 80], script: [[H(7)], [X(1), H(4)], [H(4, 2)]] },
  owl: { name: "부엉이", hp: [204, 216], patch: true, script: [[V(2), F(1)], [H(8, 2)], [WIND, H(9)], [R(2), G(12)]] },
  tiger: { name: "종이 호랑이", hp: [246, 246], boss: true, patch: true, script: [[H(8, 2)], [X(2), G(12)], [V(2), H(9)], [F(1), H(10)], [H(19)]] },
  spider: { name: "거미", hp: [180, 204], script: [[U(2), H(10)], [W(2), H(13)], [H(7, 3)]] },
  bat: { name: "박쥐", hp: [119, 136], script: [[H(8, 2)], [V(1), H(9)], [H(7), L(8)]] },
  horse: { name: "종이 말", hp: [226, 248], script: [[R(2), G(12)], [H(19)], [H(10, 2)]] },
  toad: { name: "두꺼비", hp: [370, 396], patch: true, script: [[X(2), H(13)], [W(3), H(11)], [H(31)], [U(2), G(18)]] },
  blank1: { name: "백지: 까마귀", hp: [168, 168], boss: true, patch: true, next: "blank2", script: [[WIND, H(11)], [H(9, 2)], [X(2), H(9)], [H(22)]] },
  blank2: { name: "백지: 호랑이", hp: [200, 200], boss: true, patch: true, next: "blank3", script: [[V(3), H(13)], [H(13, 2)], [F(2), G(14)], [H(30)]] },
  blank3: { name: "백지: 용", hp: [240, 240], boss: true, patch: true, script: [[F(2), H(16)], [H(10, 3)], [U(2), V(2), H(14)], [R(3), H(13)], [H(37)]] },
};
/** 장마다 나오는 무리. easy는 첫 걸음, hard는 센 싸움 */
export const PACKS = [
  { easy: [["mouse", "mouse"], ["snail"], ["moth"]], normal: [["mouse", "moth"], ["pinwheel", "mouse"], ["snail", "mouse"], ["mouse", "mouse", "mouse"]], hard: [["scissorbug"], ["pinwheel", "moth", "mouse"]], boss: ["crow"] },
  { easy: [["snake"], ["lantern"], ["wolf", "mouse"]], normal: [["wolf", "wolf"], ["octopus", "moth"], ["snake", "lantern"], ["lantern", "pinwheel"]], hard: [["owl"], ["wolf", "wolf", "lantern"]], boss: ["tiger"] },
  { easy: [["spider"], ["bat", "bat"], ["horse"]], normal: [["horse", "bat"], ["spider", "bat"], ["octopus", "spider"], ["bat", "bat", "lantern"]], hard: [["toad"], ["horse", "horse"]], boss: ["blank1"] },
];
export const CHAPTERS = ["책상 숲", "서랍 바다", "백지 산"];
/** 이기면 열리는 어려운 단계. 아래 단계의 것이 모두 쌓인다 */
export const LEVELS = ["보통", "적의 체력 +10%", "적의 힘 +1", "헌 종이 한 장을 가지고 시작한다", "쉴 때 덜 회복한다", "적의 체력 +10%", "적의 힘 +1", "최대 체력 -8", "우두머리의 체력 +15%"];
/** 그 자리의 조건. 싸움마다 하나씩 걸리고 지도에서 미리 보인다 */
export const SITES = {
  gust: { name: "열린 창", text: "접지 않고 남긴 종이는 턴이 끝나면 바람에 날려 간다" },
  damp: { name: "젖은 책상", text: "접힌 것을 또 접으면 버팀이 하나 더 준다" },
  candle: { name: "촛불 곁", text: "턴이 끝나면 맨 오른쪽 것에 불이 붙는다" },
  spin: { name: "도는 원판", text: "턴이 끝나면 맨 왼쪽 것이 맨 오른쪽으로 간다" },
  moon: { name: "달빛 드는 자리", text: "겉이 이 색이면 힘 +5" },
  spot: { name: "등잔 밑", text: "가운데 칸에 선 것은 힘이 반 더 세다" },
};
/** 장마다 나오는 조건과 우두머리의 조건 */
export const PLACES = [["gust", "moon", "spot"], ["damp", "candle", "moon", "spin"], ["spin", "spot", "gust", "damp", "candle"]], LAIR = ["gust", "candle", "spin"];
