// 도구/등록.mjs 가 만든 파일. 손으로 고치지 말 것 (games/<이름>/info.js 를 고치고 다시 등록)
export const TABLE = [
  {"id":"bomb","title":"폭탄 돌리기","desc":"말하고 넘기기, 언제 터질까","cat":"pass","people":[2,20],"who":"2명부터","time":"1분","color":"red","order":10,"art":"games/bomb/art.svg","path":"games/bomb/index.html"},
  {"id":"finger","title":"손가락 지목","desc":"손가락 올리면 한 명 콕","cat":"pass","people":[2,5],"who":"2~5명","time":"10초","color":"ice","order":20,"art":"games/finger/art.svg","path":"games/finger/index.html"},
  {"id":"fake","title":"가짜 찾기","desc":"혼자만 낱말을 몰라요","cat":"pass","people":[3,8],"who":"3~8명","time":"3분","color":"yellow","order":30,"art":"games/fake/art.svg","path":"games/fake/index.html"},
  {"id":"fold","title":"손가락 접어","desc":"해 봤으면 하나 접기","cat":"pass","people":[3,8],"who":"3~8명","time":"2분","color":"green","order":35,"art":"games/fold/art.svg","path":"games/fold/index.html"},
  {"id":"whowho","title":"누가누가","desc":"몰래 찍고 같이 개표하기","cat":"pass","people":[3,8],"who":"3~8명","time":"1분","color":"pink","order":40,"art":"games/whowho/art.svg","path":"games/whowho/index.html"},
  {"id":"either","title":"이거 저거","desc":"몰래 골라서 적은 쪽이 벌칙","cat":"pass","people":[3,8],"who":"3~8명","time":"1분","color":"white","order":60,"art":"games/either/art.svg","path":"games/either/index.html"},
  {"id":"nunchi","title":"눈치 숫자","desc":"겹치면 걸리고 꼴찌도 걸려","cat":"quick","people":[3,6],"who":"3~6명","time":"20초","color":"green","order":10,"art":"games/nunchi/art.svg","path":"games/nunchi/index.html"},
  {"id":"exact","title":"정확히 몇 초","desc":"안 보고 시간 딱 맞히기","cat":"quick","people":[2,8],"who":"2~8명","time":"2분","color":"yellow","order":20,"art":"games/exact/art.svg","path":"games/exact/index.html"},
  {"id":"guess","title":"이마 퀴즈","desc":"이마에 대고 30초 맞히기","cat":"quick","people":[2,8],"who":"2~8명","time":"3분","color":"pink","order":30,"art":"games/guess/art.svg","path":"games/guess/index.html"},
  {"id":"sniper","title":"숫자 저격","desc":"숨은 숫자를 맞히면 벌칙","cat":"quick","people":[2,8],"who":"2~8명","time":"1분","color":"red","order":40,"art":"games/sniper/art.svg","path":"games/sniper/index.html"},
  {"id":"clap","title":"삼육구 판정","desc":"틀리면 폰이 바로 잡아내요","cat":"quick","people":[2,6],"who":"2~6명","time":"1분","color":"ice","order":50,"art":"games/clap/art.svg","path":"games/clap/index.html"},
  {"id":"chosung","title":"초성 번개","desc":"말하고 탁! 시간 떠넘기기","cat":"duel","people":[2,8],"who":"둘이, 두 편","time":"1분","color":"pink","order":10,"art":"games/chosung/art.svg","path":"games/chosung/index.html"},
  {"id":"thirty","title":"31 넘기지 마","desc":"번갈아 세다가 31이면 끝","cat":"duel","people":[2,8],"who":"둘이, 두 편","time":"1분","color":"green","order":20,"art":"games/thirty/art.svg","path":"games/thirty/index.html"},
];
