// Names, descriptions and artwork. Prices and rules live in engine.js.
export const G=[
 {n:'Ruby',a:'#e2808b',b:'#c25f6d',h:'#f8cdd1',s:'M30 8H70L92 30V70L70 92H30L8 70V30Z',f:'M36 24H64L76 36V64L64 76H36L24 64V36Z'},
 {n:'Sapphire',a:'#7eacdb',b:'#5583b5',h:'#d3e5f7',s:'M50 4L94 50L50 96L6 50Z',f:'M50 24L75 50L50 76L25 50Z'},
 {n:'Emerald',a:'#7dbf9b',b:'#529873',h:'#d2eede',s:'M14 10H86Q90 10 90 14V86Q90 90 86 90H14Q10 90 10 86V14Q10 10 14 10Z',f:'M28 28H72V72H28Z'},
 {n:'Topaz',a:'#f0ad7d',b:'#cf8450',h:'#fde0c9',s:'M50 6L96 88Q97 92 92 92H8Q3 92 4 88Z',f:'M50 38L74 78H26Z'},
 {n:'Pearl',a:'#fbf8f4',b:'#b3aebc',h:'#e3dfe8',s:'M50 6A44 44 0 1 1 49.9 6Z',f:'M50 24A26 26 0 1 1 49.9 24Z'},
 {n:'Amethyst',a:'#b096da',b:'#8468b3',h:'#e4d9f5',s:'M50 4L90 27V73L50 96L10 73V27Z',f:'M50 24L73 37V63L50 76L27 63V37Z'},
 {n:'Coin',a:'#ecc873',b:'#a67c2d',h:'#fbeabf',s:'M50 4A46 46 0 1 1 49.9 4Z',f:'M35 35H65V65H35Z'}];
// A minted coin: ridged edge, raised rim, and a crown pressed into the face.
export const COINART='<circle cx="50" cy="50" r="44" fill="#b98a36"/><circle cx="50" cy="50" r="44" fill="none" stroke="#e3b95f" stroke-width="7" stroke-dasharray="5.12 4.095"/><circle cx="50" cy="50" r="39" fill="#f6dc9a"/><circle cx="50" cy="51" r="34" fill="#c99c45"/><circle cx="50" cy="52" r="32.5" fill="#ecc873"/><g stroke-linejoin="round" stroke-width="5"><path d="M33 65V42L42 50L50 36L58 50L67 42V65Z" fill="#fbe9b8" stroke="#fbe9b8" transform="translate(0 2)"/><path d="M33 65V42L42 50L50 36L58 50L67 42V65Z" fill="#a67c2d" stroke="#a67c2d"/></g>';
export const L=(d,w=10)=>`<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
export const P={
 bomb:{n:'Bomb',d:'Pops the 8 gems around it.',i:'<circle cx="45" cy="60" r="32"/>'+L('M62 34L76 18L88 24',9)},
 spark:{n:'Spark',d:'Zaps up to 3 random gems.',i:'<path d="M60 4L18 56H44L36 96L82 40H54Z"/>'},
 beam:{n:'Beam',d:'Clears its row.',i:L('M8 50H92M24 32L6 50L24 68M76 32L94 50L76 68',12)},
 drill:{n:'Drill',d:'Clears its column.',i:L('M50 8V92M32 24L50 6L68 24M32 76L50 94L68 76',12)},
 star:{n:'Star',d:'Worth 8 gems.',i:'<path d="M50 4L63 36L97 39L71 61L79 95L50 77L21 95L29 61L3 39L37 36Z"/>'},
 glass:{n:'Glass',d:'Shatters if a neighbor pops. Worth 4.',i:'<path d="M20 6L52 14L44 44L14 38ZM60 18L90 8L94 46L56 46ZM12 50L42 56L34 94L6 82ZM54 58L92 58L80 94L46 90Z"/>'},
 seed:{n:'Seed',d:'Turns its neighbors its own color.',i:'<path d="M50 60Q14 60 12 22Q48 22 50 60M50 48Q54 10 90 10Q88 48 50 48"/>'+L('M50 96V50',8)},
 bell:{n:'Bell',d:'Adds 2 to the multiplier.',i:'<path d="M50 8Q78 12 78 50L90 74H10L22 50Q22 12 50 8Z"/><circle cx="50" cy="86" r="10"/>'},
 vault:{n:'Vault',d:'Gains 2 value for every move it waits.',i:'<path d="M12 44H88V92H12Z"/>'+L('M28 44V30Q28 10 50 10Q72 10 72 30V44',11)},
 egg:{n:'Egg',d:'Turns up to 2 random gems into special gems.',i:'<path d="M50 6Q84 34 84 62Q84 94 50 94Q16 94 16 62Q16 34 50 6Z"/>'},
 hourglass:{n:'Hourglass',d:'Gives back a move, or 3 seconds.',i:'<path d="M18 6H82V18Q80 38 58 50Q80 62 82 82V94H18V82Q20 62 42 50Q20 38 18 18Z"/>'},
 prism:{n:'Prism',d:'Pops every gem of its color.',i:'<path d="M50 4L61 39L96 50L61 61L50 96L39 61L4 50L39 39Z"/>'}};
// up = what you gain, dn = what it costs you.
export const RL={
 lens:{n:'Ruby Lens',up:'Rubies are worth 3 times as much.'},
 abacus:{n:'Abacus',up:'Each line of 4 or more adds 3 to the multiplier.'},
 album:{n:'Collector’s Album',up:'Adds 1 to the multiplier for each different special gem in a move.'},
 cross:{n:'Crosscut Saw',up:'Beams and Drills clear both ways.'},
 slow:{n:'Slow Burn',up:'Each move without a special gem stores 1 multiplier. The next special gem spends it all.'},
 snow:{n:'Snowball',up:'Moves that chain add 1 multiplier to later moves.',dn:'A move that doesn’t chain resets it.'},
 fuse:{n:'Fuse Box',up:'Every burst set off by a special gem adds 1 to the multiplier.',dn:'3 fewer moves.'},
 crown:{n:'Heavy Crown',up:'Doubles all scores.',dn:'6 fewer moves.'},
 dice:{n:'Loaded Dice',up:'Special gems appear twice as often.',dn:'Plain gems are worth half.'},
 purist:{n:'Purist’s Vow',up:'Moves with no special gem score triple.',dn:'All other moves score 40% less.'},
 coin:{n:'Gambler’s Coin',up:'Each move has a 50% chance to score triple.',dn:'Otherwise it scores half.'},
 long:{n:'Long Candle',up:'7 extra moves.',dn:'Targets are 25% higher.'},
 last:{n:'Last Call',up:'Your final 5 moves score triple.',dn:'Earlier moves score 25% less.'},
 four:{n:'Missing Color',up:'One gem color disappears, so chains run wild.',dn:'Everything scores 60% less.'},
 tall:{n:'Plumb Line',up:'Gems matched vertically are worth triple.',dn:'Gems matched sideways are worth half.'},
 keg:{n:'Powder Keg',up:'Bombs reach 2 gems away and appear a bit more often.',dn:'You see fewer of everything else.'},
 magnet:{n:'Coin Magnet',up:'Coins blown up by special gems or items pay too.'},
 piggy:{n:'Piggy Bank',up:'After each round, earn 1 coin for every 4 you hold, up to 6.'},
 pockets:{n:'Deep Pockets',up:'Adds 1 to the multiplier for every 8 coins you hold.'},
 toll:{n:'Toll Booth',up:'Every move scores 50% more.',dn:'Every move costs 1 coin. Rests when you have none.'},
 mint:{n:'Royal Mint',up:'Coins pay double.',dn:'Coins add nothing to your score.'},
 well:{n:'Wishing Well',up:'The move after you earn coins scores triple.'},
 midas:{n:'Midas Glove',up:'Every special gem you pop pays 1 coin.'},
 iou:{n:'IOU',up:'Get 15 coins right now.',dn:'Targets are 15% higher for good. Can’t be sold.'}};
export const IT={hammer:{n:'Hammer',d:'Pop any one gem.',aim:1},dynamite:{n:'Dynamite',d:'Blow up a 3 by 3 area.',aim:1},candle:{n:'Candle',d:'5 more moves, or 15 seconds.'},shuffle:{n:'Shuffle',d:'Mix up the board.'},rain:{n:'Coin Rain',d:'Turns 6 plain gems into coins.'},tonic:{n:'Tonic',d:'Your next move scores triple.'}};
// Which part of the score a relic touches: value x multiplier x final score.
export const KIND={lens:'value',tall:'value',magnet:'coins',piggy:'coins',mint:'coins',midas:'coins',iou:'coins',pockets:'mult',toll:'score',well:'score',abacus:'mult',album:'mult',slow:'mult',snow:'mult',fuse:'mult',crown:'score',purist:'score',coin:'score',last:'score',four:'chains',long:'moves',cross:'powers',dice:'powers',keg:'powers'};
export const KN={value:'Gem value',mult:'Multiplier',score:'Final score',chains:'Chains',moves:'Moves',powers:'Special gems',coins:'Coins'};
