/* 영어 단어 탐험 문제은행 (연령별 누적: 6세 150 · 7세 250 · 8세 400 · 9세 650 · 10세 1,000 목표)
   줄 형식: @나이|분류|예문틀  다음 줄들에 단어=뜻=그림 (;로 구분). 그림이 없으면 뜻 보고 고르기로 출제(그림 에셋 필요 목록에 들어감).
   그림: 이모지, '#rrggbb'(색깔 견본), '=글자'(큰 글자). 예문틀: {w}=단어, {a}=a/an+단어, {is}=is/are. 단어 뒤 ~예문 으로 직접 지정 가능 */
(function(){
const SRC=`@6|동물|Look at the {w}!
dog=개=🐶;cat=고양이=🐱;rabbit=토끼=🐰;bear=곰=🐻;pig=돼지=🐷;cow=소=🐮;horse=말=🐴;sheep=양=🐑;chicken=닭=🐔;duck=오리=🦆;fish=물고기=🐟;bird=새=🐦;frog=개구리=🐸;monkey=원숭이=🐵;lion=사자=🦁;tiger=호랑이=🐯;elephant=코끼리=🐘;giraffe=기린=🦒;zebra=얼룩말=🦓;mouse=쥐=🐭;snake=뱀=🐍;turtle=거북=🐢;whale=고래=🐳;penguin=펭귄=🐧;owl=부엉이=🦉;bee=벌=🐝;ant=개미=🐜;butterfly=나비=🦋;fox=여우=🦊;panda=판다=🐼
@6|과일|I like this {w}.
apple=사과=🍎;banana=바나나=🍌;grape=포도=🍇;strawberry=딸기=🍓;orange=오렌지=🍊;lemon=레몬=🍋;peach=복숭아=🍑;cherry=체리=🍒;watermelon=수박=🍉;pear=배(과일)=🍐;pineapple=파인애플=🍍;kiwi=키위=🥝;melon=멜론=🍈;mango=망고=🥭;coconut=코코넛=🥥
@6|색깔|My ball is {w}.
red=빨간색=#e5484d;blue=파란색=#1d8fef;yellow=노란색=#ffd400;green=초록색=#16a463;purple=보라색=#8e44ad;brown=갈색=#8b5a2b;black=검은색=#222222;white=흰색=#ffffff;pink=분홍색=#ff8fc8;gray=회색=#9aa0a6
@6|숫자|Can you count to {w}?
one=하나(1)==1;two=둘(2)==2;three=셋(3)==3;four=넷(4)==4;five=다섯(5)==5;six=여섯(6)==6;seven=일곱(7)==7;eight=여덟(8)==8;nine=아홉(9)==9;ten=열(10)==10
@6|가족|This is my {w}.
mom=엄마=👩;dad=아빠=👨;baby=아기=👶;boy=남자아이=👦;girl=여자아이=👧;grandma=할머니=👵;grandpa=할아버지=👴;family=가족=👪
@6|몸|Touch your {w}.
eye=눈=👁️;ear=귀=👂;nose=코=👃;mouth=입=👄;hand=손=✋;foot=발=🦶;leg=다리=🦵;arm=팔=💪;tooth=이(치아)=🦷;finger=손가락=☝️
@6|생활용품|Where is the {w}?
bed=침대=🛏️;chair=의자=🪑;door=문=🚪;window=창문=🪟;cup=컵=🥤;spoon=숟가락=🥄;clock=시계=🕰️;bag=가방=👜;key=열쇠=🔑;box=상자=📦;ball=공=⚽;teddy bear=곰 인형=🧸;book=책=📕;phone=전화기=📱;TV=텔레비전=📺;umbrella=우산=☂️;soap=비누=🧼;toothbrush=칫솔=🪥;balloon=풍선=🎈;gift=선물=🎁;house=집=🏠
@6|음식|Here is the {w}.
milk=우유=🥛;bread=빵=🍞;egg=달걀=🥚;rice=밥=🍚;cake=케이크=🍰;cookie=쿠키=🍪;candy=사탕=🍬;ice cream=아이스크림=🍦;pizza=피자=🍕;juice=주스=🧃;water=물=💧;cheese=치즈=🧀;carrot=당근=🥕;corn=옥수수=🌽
@6|탈것|I can see {a}.
car=자동차=🚗;bus=버스=🚌;train=기차=🚆;airplane=비행기=✈️;bike=자전거=🚲;boat=보트=⛵
@6|자연|Look at the {w}.
sun=해=☀️;moon=달=🌙;star=별=⭐;tree=나무=🌳;flower=꽃=🌸;rain=비=🌧️;snow=눈(날씨)=❄️;cloud=구름=☁️;rainbow=무지개=🌈;sea=바다=🌊
@6|기본 동작|I can {w}.
run=달리다=🏃;swim=수영하다=🏊;sleep=자다=😴;cry=울다=😢;laugh=웃다=😂;sing=노래하다=🎤;dance=춤추다=💃;read=읽다=📖;write=쓰다=✍️;walk=걷다=🚶;clap=박수 치다=👏;wave=손을 흔들다=👋
@6|옷|I wear my {w}.
hat=모자=👒;shoe=신발=👟;sock=양말=🧦;shirt=셔츠=👕
@7|학용품|Where {is} my {w}?
pencil=연필=✏️;eraser=지우개=;crayon=크레용=🖍️;ruler=자=📏;scissors=가위=✂️;glue=풀(붙이는 것)=;notebook=공책=📓;pen=펜=🖊️;desk=책상=;paper=종이=📄;backpack=책가방=🎒;school=학교=🏫;teacher=선생님=;computer=컴퓨터=💻;paint=물감=🎨
@7|음식|Here is the {w}.
sandwich=샌드위치=🥪;hamburger=햄버거=🍔;noodle=국수=🍜;soup=수프=🍲;salad=샐러드=🥗;meat=고기=🍖;hot dog=핫도그=🌭;potato=감자=🥔;tomato=토마토=🍅;onion=양파=🧅;mushroom=버섯=🍄;honey=꿀=🍯;butter=버터=🧈;popcorn=팝콘=🍿;chocolate=초콜릿=🍫;donut=도넛=🍩
@7|동물|Look at the {w}!
dolphin=돌고래=🐬;shark=상어=🦈;octopus=문어=🐙;crab=게=🦀;snail=달팽이=🐌;squirrel=다람쥐=🐿️;deer=사슴=🦌;camel=낙타=🐫;kangaroo=캥거루=🦘;koala=코알라=🐨;wolf=늑대=🐺;spider=거미=🕷️
@7|옷|I wear my {w}.
dress=원피스=👗;pants=바지=👖;coat=코트=🧥;scarf=목도리=🧣;gloves=장갑=🧤;boots=부츠=👢;glasses=안경=👓;cap=야구 모자=🧢;swimsuit=수영복=🩱;ring=반지=💍
@7|날씨|It is {w} today.
sunny=맑은=;rainy=비 오는=☔;snowy=눈 오는=;windy=바람 부는=🌬️;cloudy=흐린=🌥️;hot=더운=🥵;cold=추운=🥶;storm=폭풍=⛈️~A storm is coming.;lightning=번개=⚡~I see lightning in the sky.
@7|기본 동작|I can {w}.
go=가다=;come=오다=;sit=앉다=;stand=서다=;open=열다=;close=닫다=;look=보다=👀;cook=요리하다=🍳;play=놀다=;help=돕다=;wash=씻다=;climb=오르다=🧗;throw=던지다=;catch=잡다=;push=밀다=;pull=당기다=;ride=타다=🚴;drive=운전하다=🚘;fly=날다=;give=주다=
@7|생활용품|Where is the {w}?
toilet=변기=🚽;sofa=소파=🛋️;mirror=거울=🪞;bathtub=욕조=🛁;candle=양초=🕯️;basket=바구니=🧺;broom=빗자루=🧹;bucket=양동이=🪣;pillow=베개=;blanket=담요=
@7|몸|Touch your {w}.
face=얼굴=;neck=목=;knee=무릎=;shoulder=어깨=;tongue=혀=👅;brain=뇌=🧠~My brain helps me think.;bone=뼈=🦴~A dog likes a bone.
@7|생활|I like {w}.
friend=친구=~You are my friend.;brother=남자 형제=~This is my brother.;sister=여자 형제=~This is my sister.;music=음악=🎵;game=게임=🎮;picture=그림=🖼️~Look at this picture.
@8|자연|Look at the {w}.
mountain=산=⛰️;river=강=;lake=호수=;forest=숲=🌲;beach=해변=🏖️;island=섬=🏝️;desert=사막=🏜️;volcano=화산=🌋;rock=바위=🪨;sand=모래=;leaf=나뭇잎=🍃;grass=풀(잔디)=🌿;seed=씨앗=🌱;wind=바람=~The wind is strong.;sky=하늘=;fire=불=🔥;ice=얼음=🧊;waterfall=폭포=~The waterfall is very tall.;earth=지구=🌍;cactus=선인장=🌵
@8|장소|Let's go to the {w}.
park=공원=;zoo=동물원=;hospital=병원=🏥;bank=은행=🏦;library=도서관=;store=가게=🏪;market=시장=;restaurant=식당=;museum=박물관=🏛️;farm=농장=;city=도시=🏙️;town=마을=;castle=성=🏰;stadium=경기장=🏟️;post office=우체국=🏤;factory=공장=🏭;tent=텐트=⛺;bridge=다리(건너는)=🌉;hotel=호텔=🏨;airport=공항=
@8|직업|Look! It's {a}.
doctor=의사=;nurse=간호사=;chef=요리사=;police officer=경찰관=👮;firefighter=소방관=;farmer=농부=;singer=가수=;pilot=조종사=;scientist=과학자=;artist=화가=;driver=운전기사=;vet=수의사=;baker=제빵사=;dentist=치과 의사=;king=왕=👑;queen=여왕=
@8|동사|I want to {w}.
think=생각하다=🤔;learn=배우다=;teach=가르치다=;build=짓다=🏗️;break=깨뜨리다=;find=찾다=🔍;lose=잃어버리다=;buy=사다=;sell=팔다=;send=보내다=;carry=나르다=;hide=숨다=🙈;shout=외치다=📣;whisper=속삭이다=;smile=미소 짓다=😊;hug=안아 주다=🤗;share=나누다=;wait=기다리다=⏳;finish=끝내다=🏁;start=시작하다=;plant=심다=~Let's plant a tree.;count=세다=🔢;choose=고르다=;win=이기다=;travel=여행하다=🧳;visit=방문하다=;remember=기억하다=;forget=잊다=;borrow=빌리다=;clean=청소하다=🧽
@8|형용사|It is {w}.
big=큰=;small=작은=;tall=키가 큰=;short=짧은=;long=긴=;fast=빠른=;slow=느린=;heavy=무거운=;light=가벼운=;old=오래된=;new=새로운=🆕;young=어린=;dirty=더러운=;full=가득 찬=;empty=비어 있는=;loud=시끄러운=🔊;quiet=조용한=;soft=부드러운=;hard=단단한=;wet=젖은=;dry=마른=;sweet=달콤한=🍭;bitter=쓴=;salty=짠=;strong=강한=;weak=약한=;easy=쉬운=;difficult=어려운=;beautiful=아름다운=;cute=귀여운=;funny=재미있는=;dark=어두운=🌑;bright=밝은=
@8|감정|I feel {w}.
happy=행복한=😀;sad=슬픈=😞;angry=화난=😠;scared=겁먹은=😨;surprised=놀란=😲;tired=피곤한=🥱;bored=심심한=😑;excited=신이 난=🤩;shy=수줍은=😳;proud=자랑스러운=;worried=걱정되는=😟;lonely=외로운=;brave=용감한=;calm=차분한=😌;sick=아픈=🤒;hungry=배고픈=
@8|시간|I like {w}.
morning=아침=🌅;night=밤=🌃;day=낮(하루)=;week=주(일주일)=;month=달(월)=📅;year=해(년)=;today=오늘=~I am happy today.;tomorrow=내일=~See you tomorrow.;yesterday=어제=~I played yesterday.;Monday=월요일=;Sunday=일요일=;spring=봄=🌷;summer=여름=;fall=가을=🍂;winter=겨울=⛄
@9|교통|I can see {a}.
subway=지하철=🚇;taxi=택시=🚕;truck=트럭=🚚;ambulance=구급차=🚑;fire truck=소방차=🚒;police car=경찰차=🚓;helicopter=헬리콥터=🚁;rocket=로켓=🚀;ship=배(큰 배)=🚢;motorcycle=오토바이=🏍️;scooter=킥보드=🛴;tractor=트랙터=🚜;van=승합차=🚐;tram=전차=🚊;cable car=케이블카=🚡;parachute=낙하산=🪂;canoe=카누=🛶;skateboard=스케이트보드=🛹;wheel=바퀴=;traffic light=신호등=🚦;road=도로=🛣️;ticket=표(티켓)=🎫
@9|생활 공간|This is the {w}.
living room=거실=;bedroom=침실=;kitchen=부엌=;bathroom=욕실=;garden=정원=;garage=차고=;roof=지붕=;floor=바닥=;wall=벽=🧱;stairs=계단=~Walk up the stairs.;elevator=엘리베이터=🛗;closet=옷장=;shelf=선반=;curtain=커튼=;carpet=카펫=;refrigerator=냉장고=;oven=오븐=;shower=샤워기=🚿;apartment=아파트=🏢;yard=마당=;fence=울타리=;gate=대문=;balcony=발코니=;basement=지하실=
@9|과학|We learn about {w}.
science=과학=;magnet=자석=🧲;experiment=실험=🧪;microscope=현미경=🔬;telescope=망원경=🔭;robot=로봇=🤖;machine=기계=⚙️;battery=배터리=🔋;electricity=전기=;shadow=그림자=;gas=기체=;liquid=액체=;solid=고체=;heat=열=;temperature=온도=🌡️;weight=무게=⚖️;root=뿌리=;stem=줄기=;bug=벌레=🐛;season=계절=;weather=날씨=;air=공기=;energy=에너지=;sound=소리=;motion=움직임=;speed=속도=;force=힘=;float=뜨다=~Wood can float on water.;sink=가라앉다=~A stone will sink in water.;melt=녹다=~Ice cream can melt.;freeze=얼다=~Water can freeze.;boil=끓다=~Water boils at 100 degrees.;mix=섞다=~Mix red and yellow.;measure=재다=~Measure the desk.;observe=관찰하다=~Observe the ants.;predict=예측하다=~Can you predict the weather?;result=결과=~Look at the result.
@9|상황 표현|{w}
Thank you.=고마워요.=;I'm sorry.=미안해요.=;Excuse me.=실례합니다.=;Good morning.=좋은 아침이에요.=;Good night.=잘 자요.=;See you later.=나중에 봐요.=;Nice to meet you.=만나서 반가워요.=;How are you?=어떻게 지내요?=;I'm fine.=잘 지내요.=;What's your name?=이름이 뭐예요?=;How old are you?=몇 살이에요?=;Help me, please.=도와주세요.=;Let's play!=같이 놀자!=;Happy birthday!=생일 축하해!=;Be careful!=조심해!=;Wait a minute.=잠깐만요.=;I'm hungry.=배고파요.=;I'm thirsty.=목말라요.=;Can I have some water?=물 좀 주시겠어요?=;Where is the restroom?=화장실이 어디예요?=;I don't know.=잘 모르겠어요.=;I like it.=마음에 들어요.=;Good job!=잘했어!=;Come here.=이리 와.=;Sit down, please.=앉아 주세요.=;Stand up, please.=일어나 주세요.=;Open the door, please.=문을 열어 주세요.=;It's my turn.=내 차례야.=;Let's go!=가자!=;Goodbye.=잘 가요.=
@9|운동|I like {w}.
soccer=축구=;baseball=야구=⚾;basketball=농구=🏀;tennis=테니스=🎾;volleyball=배구=🏐;swimming=수영(운동)=;skiing=스키=⛷️;skating=스케이트=⛸️;golf=골프=⛳;badminton=배드민턴=🏸;bowling=볼링=🎳;boxing=권투=🥊;team=팀=~We are a team.;player=선수=~He is a good player.;race=경주=~Let's have a race.;medal=메달=🏅
@9|동물|Look at the {w}!
eagle=독수리=🦅;parrot=앵무새=🦜;peacock=공작=🦚;flamingo=플라밍고=🦩;swan=백조=🦢;bat=박쥐=🦇;hedgehog=고슴도치=🦔;raccoon=너구리=🦝;otter=수달=🦦;sloth=나무늘보=🦥;gorilla=고릴라=🦍;hippo=하마=🦛;rhino=코뿔소=🦏;crocodile=악어=🐊;lizard=도마뱀=🦎;seal=바다표범(물개)=🦭;ladybug=무당벌레=🐞;mosquito=모기=🦟;worm=지렁이=🪱;beetle=딱정벌레=🪲;jellyfish=해파리=
@9|악기|I can play the {w}.
piano=피아노=🎹;guitar=기타=🎸;drum=북(드럼)=🥁;violin=바이올린=🎻;trumpet=트럼펫=🎺;saxophone=색소폰=🎷;flute=플루트=;harp=하프=;bell=종=🔔;accordion=아코디언=🪗
@9|음식|Here is the {w}.
vegetable=채소=🥬;breakfast=아침 식사=;lunch=점심 식사=;dinner=저녁 식사=;snack=간식=;dessert=후식=🍮;pancake=팬케이크=🥞;spaghetti=스파게티=🍝;dumpling=만두=🥟;rice cake=떡=🍡;bean=콩=🫘;pepper=고추=🌶️;garlic=마늘=🧄;cucumber=오이=🥒;broccoli=브로콜리=🥦;eggplant=가지=🍆;peanut=땅콩=🥜;salt=소금=🧂;sugar=설탕=;fruit=과일=
@9|도형|Draw {a}.
circle=원=⭕;square=정사각형=;triangle=삼각형=🔺;heart=하트=❤️;diamond=다이아몬드=💎;line=선=;dot=점=;rectangle=직사각형=
@9|숫자|Can you count to {w}?
eleven=열하나(11)==11;twelve=열둘(12)==12;thirteen=열셋(13)==13;fourteen=열넷(14)==14;fifteen=열다섯(15)==15;sixteen=열여섯(16)==16;seventeen=열일곱(17)==17;eighteen=열여덟(18)==18;nineteen=열아홉(19)==19;twenty=스물(20)==20;thirty=서른(30)==30;fifty=쉰(50)==50;hundred=백(100)==100
@9|사람|Look at the {w}.
man=남자=;woman=여자=;people=사람들=;neighbor=이웃=;child=어린이=🧒;adult=어른=;twin=쌍둥이=;guest=손님=;leader=지도자=;hero=영웅=🦸;prince=왕자=🤴;princess=공주=👸
@9|물건과 생각|Here is the {w}.
idea=생각(아이디어)=💡;dream=꿈=💭;secret=비밀=🤫;magic=마법=🪄;story=이야기=;question=질문=❓;answer=대답=;problem=문제=;mistake=실수=;luck=행운=🍀;fun=재미=;party=파티=🎉;holiday=휴일=;vacation=방학=;birthday=생일=🎂;card=카드=🃏;letter=편지=✉️;map=지도=🗺️;flag=깃발=🚩;treasure=보물=💰;coin=동전=🪙;money=돈=💵;price=가격=;list=목록=📋;plan=계획=;tool=도구=🔧;hammer=망치=🔨;rope=밧줄=🪢;ladder=사다리=🪜;lock=자물쇠=🔒;flashlight=손전등=🔦;compass=나침반=🧭
@10|환경|We talk about {w}.
environment=환경=;pollution=오염=;recycle=재활용하다=♻️~We recycle cans.;trash=쓰레기=🗑️;plastic=플라스틱=;bottle=병=;can=캔=🥫;save=아끼다=~Let's save water.;protect=보호하다=~We protect animals.;nature=자연=;climate=기후=;global warming=지구 온난화=;ocean=대양=;wildlife=야생 동물=;species=(생물의) 종=;habitat=서식지=;extinct=멸종된=~Dinosaurs are extinct.;endangered=멸종 위기의=~Pandas were endangered.;solar panel=태양광 패널=;wind power=풍력=;electric car=전기차=;reuse=다시 쓰다=~Reuse your bag.;reduce=줄이다=~Reduce trash.;waste=낭비하다=~Don't waste food.;carbon=탄소=;oxygen=산소=;smoke=연기=💨;dust=먼지=;flood=홍수=;drought=가뭄=;earthquake=지진=;tornado=회오리바람=🌪️;disaster=재난=;rescue=구조하다=~They rescue the cat.;volunteer=자원봉사자=;forest fire=산불=;compost=퇴비=;wetland=습지=
@10|우주|We learn about {w}.
space=우주=🌌;planet=행성=🪐;astronaut=우주비행사=;galaxy=은하=;comet=혜성=☄️;meteor=유성(별똥별)=🌠;satellite=인공위성=🛰️;orbit=궤도=;gravity=중력=;alien=외계인=👽;UFO=미확인 비행 물체=🛸;Mars=화성=;Jupiter=목성=;Saturn=토성=;Venus=금성=;Mercury=수성=;Neptune=해왕성=;Uranus=천왕성=;crater=분화구=;launch=발사하다=~They launch the rocket.;spaceship=우주선=;sunlight=햇빛=;sunrise=해돋이=;sunset=해넘이=🌇;eclipse=일식=;constellation=별자리=;solar system=태양계=;atmosphere=대기=;rover=탐사 로봇=;mission=임무=;countdown=카운트다운=;light-year=광년=;astronomer=천문학자=;black hole=블랙홀=;moonlight=달빛=
@10|과학|We learn about {w}.
atom=원자=⚛️;cell=세포=;germ=세균=🦠;virus=바이러스=;vaccine=백신=💉;medicine=약=💊;health=건강=;muscle=근육=;blood=피=🩸;pulse=맥박=~Feel your pulse.;lung=폐=🫁;stomach=위(배 속)=;skin=피부=;DNA=디엔에이(유전 정보)=🧬;fossil=화석=;dinosaur=공룡=🦕;mammal=포유류=;reptile=파충류=;insect=곤충=;laboratory=실험실=;invention=발명=;inventor=발명가=;discover=발견하다=~They discover a new star.;research=연구하다=~Scientists research the sea.;data=자료=;graph=그래프=📈;chart=표(도표)=📊;volume=부피=;mass=질량=;pressure=압력=;friction=마찰=;lever=지레=;pulley=도르래=;circuit=회로=;current=전류=;reflection=반사=;evaporate=증발하다=~Water can evaporate in the sun.;magnifying glass=돋보기=;thermometer=온도계=;skeleton=뼈대(골격)=
@10|성격|My friend is {w}.
kind=친절한=;honest=정직한=;curious=호기심 많은=🧐;creative=창의적인=;patient=참을성 있는=;polite=예의 바른=;generous=너그러운=;friendly=다정한=;lazy=게으른=;diligent=부지런한=;careful=조심성 있는=;careless=부주의한=;clever=영리한=;wise=지혜로운=;confident=자신감 있는=😎;humble=겸손한=;responsible=책임감 있는=;cheerful=쾌활한=;gentle=온화한=;selfish=이기적인=;rude=무례한=;talkative=말이 많은=;active=활발한=;thoughtful=사려 깊은=;fair=공정한=;loyal=충실한=;independent=독립적인=
@10|개념|We talk about {w}.
time=시간=;history=역사=;future=미래=;past=과거=;present=현재=;culture=문화=;language=언어=;country=나라=;world=세계=;peace=평화=☮️;freedom=자유=;rule=규칙=;law=법=;right=권리=;duty=의무=;safety=안전=;danger=위험=⚠️;difference=차이=;reason=이유=;example=예(보기)=;information=정보=;communication=의사소통=;community=공동체=;tradition=전통=;festival=축제=🎊;technology=과학 기술=;economy=경제=;nation=국가=
@10|개념 형용사|It is {w}.
similar=비슷한=;important=중요한=;necessary=필요한=;possible=가능한=;impossible=불가능한=;amazing=놀라운=;terrible=끔찍한=;wonderful=멋진=;delicious=맛있는=😋;dangerous=위험한=;famous=유명한=;popular=인기 있는=;special=특별한=;strange=이상한=;useful=쓸모 있는=;enough=충분한=;different=다른=;same=같은=;whole=전체의=;real=진짜의=;fake=가짜의=;ancient=고대의=;modern=현대의=;huge=거대한=;tiny=아주 작은=;narrow=좁은=;wide=넓은=;deep=깊은=;shallow=얕은=;smooth=매끄러운=;rough=거친=;sharp=날카로운=;dull=무딘=;fresh=신선한=;rotten=썩은=
@10|동사|Can you {w}?
respect=존중하다=;cooperate=협동하다=;compare=비교하다=;explain=설명하다=;imagine=상상하다=;decide=결정하다=;solve=해결하다=;succeed=성공하다=;fail=실패하다=;practice=연습하다=;improve=나아지다=;prepare=준비하다=;create=만들어 내다=;understand=이해하다=;believe=믿다=;agree=동의하다=;arrive=도착하다=;leave=떠나다=;return=돌아오다=;enter=들어가다=;exit=나가다=;follow=따라가다=;guide=안내하다=;invite=초대하다=;celebrate=축하하다=🥳;complain=불평하다=;argue=말다툼하다=;apologize=사과하다=;forgive=용서하다=;promise=약속하다=;collect=모으다=;gather=모이다=;divide=나누다=;multiply=곱하다=;subtract=빼다=;add=더하다=➕;spend=(돈을) 쓰다=;earn=(돈을) 벌다=;repair=고치다=;design=설계하다=;explore=탐험하다=;examine=조사하다=;investigate=수사하다=🕵️;notice=알아차리다=;recognize=알아보다=;describe=묘사하다=;express=표현하다=;introduce=소개하다=;announce=발표하다=📢;translate=번역하다=;continue=계속하다=;stop=멈추다=🛑
@10|추상 명사|We talk about {w}.
adventure=모험=;journey=여행(긴 여정)=;courage=용기=;wisdom=지혜=;knowledge=지식=;skill=기술(솜씨)=;talent=재능=;goal=목표(골)=🥅;contest=대회=;effort=노력=;habit=습관=;memory=기억=;emotion=감정=;opinion=의견=;fact=사실=;truth=진실=;lie=거짓말=;chance=기회=;choice=선택=;experience=경험=;government=정부=;citizen=시민=;president=대통령=;capital=수도=;continent=대륙=
@10|직업|Look! It's {a}.
engineer=기술자(엔지니어)=;architect=건축가=;journalist=기자=;photographer=사진작가=;programmer=프로그래머=;designer=디자이너=;lawyer=변호사=;judge=판사=;soldier=군인=;mechanic=정비사=;librarian=사서=;zookeeper=사육사=;author=작가=;musician=음악가=;athlete=운동선수=
@10|세계와 방향|I want to visit {w}.
Korea=한국=;America=미국=;Japan=일본=;China=중국=;England=영국=;France=프랑스=;Canada=캐나다=;Australia=호주=;Africa=아프리카=;Asia=아시아=;Europe=유럽=;north=북쪽=~Go north.;south=남쪽=~Birds fly south.;east=동쪽=~The sun rises in the east.;west=서쪽=~The sun sets in the west.
@10|짧은 문장|{w}
I brush my teeth every morning.=나는 매일 아침 이를 닦아요.=;She is reading a book.=그녀는 책을 읽고 있어요.=;We recycle plastic bottles.=우리는 플라스틱 병을 재활용해요.=;The Earth goes around the Sun.=지구는 태양 주위를 돌아요.=;It is raining outside.=밖에 비가 와요.=;My favorite subject is science.=내가 가장 좋아하는 과목은 과학이에요.=;Can you help me, please?=저를 도와줄 수 있나요?=;I want to be a scientist.=나는 과학자가 되고 싶어요.=;Turn off the lights.=불을 꺼 주세요.=;Let's save water.=물을 아껴 써요.=;The moon is very bright tonight.=오늘 밤 달이 아주 밝아요.=;Plants need sunlight and water.=식물은 햇빛과 물이 필요해요.=;He is taller than me.=그는 나보다 키가 커요.=;I am good at drawing.=나는 그림을 잘 그려요.=;What time is it now?=지금 몇 시예요?=;Where do you live?=너는 어디에 살아?=;I have a cold.=나는 감기에 걸렸어요.=;Don't run in the hallway.=복도에서 뛰지 마세요.=;Wash your hands before eating.=먹기 전에 손을 씻어요.=;The store is closed today.=오늘 가게는 문을 닫았어요.=;I'm looking for my cat.=나는 내 고양이를 찾고 있어요.=;Ice melts in the sun.=얼음은 햇볕에 녹아요.=;We are on the same team.=우리는 같은 팀이에요.=;How much is this?=이거 얼마예요?=;It's time for bed.=잘 시간이에요.=;I can ride a bike.=나는 자전거를 탈 수 있어요.=;Please be quiet in the library.=도서관에서는 조용히 해 주세요.=;Thank you for your help.=도와줘서 고마워요.=;My brother is two years older than me.=우리 형은 나보다 두 살 많아요.=;Bees make honey.=벌은 꿀을 만들어요.=;Whales are mammals.=고래는 포유류예요.=;I forgot my homework.=나는 숙제를 잊어버렸어요.=;Let's take turns.=차례대로 하자.=;The water is boiling.=물이 끓고 있어요.=;Magnets attract iron.=자석은 철을 끌어당겨요.=;I'm proud of you.=네가 자랑스러워.=;Which one do you like?=어느 것이 좋아?=;Dinner is ready.=저녁이 준비됐어요.=;I usually walk to school.=나는 보통 걸어서 학교에 가요.=;It's sunny and warm today.=오늘은 맑고 따뜻해요.=`;
const PLURAL=new Set(['scissors','glasses','pants','gloves','boots','stairs','people']);
const art=w=>(/^(UFO|uni)/.test(w)?'a ':/^[aeiouAEIOU]/.test(w)?'an ':'a ')+w;
const words=[];let cur=null;const seen=new Set(),dupes=[];
SRC.split('\n').forEach(line=>{line=line.trim();if(!line)return;
 if(line[0]==='@'){const [a,c,t]=line.slice(1).split('|');cur={age:+a,cat:c,tpl:t};return}
 line.split(';').forEach(e=>{e=e.trim();if(!e)return;let ex=null;const ti=e.indexOf('~');if(ti>=0){ex=e.slice(ti+1);e=e.slice(0,ti)}
  const parts=e.split('=');const w=parts[0],ko=parts[1],img=parts.slice(2).join('=')||'';
  if(seen.has(w.toLowerCase()))dupes.push(w);seen.add(w.toLowerCase());
  const sentence=cur.tpl==='{w}';
  const example=ex||(sentence?w:cur.tpl.replace('{w}',w).replace('{a}',art(w)).replace('{is}',PLURAL.has(w)?'are':'is'));
  const id='en-'+w.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  words.push({id,word:w,ko,age:cur.age,cat:cur.cat,img,example,exampleAuto:!ex&&!sentence,sentence,
   level:0,difficulty:cur.age-5})});
});
// 같은 그림이 두 단어에 쓰이면 뜻 보고 고르기로 바꾼다 (그림과 정답이 하나로 일치하도록)
const byImg={};words.forEach(w=>{if(w.img){(byImg[w.img]=byImg[w.img]||[]).push(w)}});Object.values(byImg).forEach(l=>{if(l.length>1)l.forEach(w=>{w.imgConflict=true;w.img=''})});
// 단계: 나이별 3단계 (6세 1~3, 7세 4~6, 8세 7~9, 9세 10~12, 10세 13~15)
[6,7,8,9,10].forEach(a=>{const l=words.filter(w=>w.age===a);l.forEach((w,i)=>{w.level=(a-6)*3+1+Math.floor(i*3/l.length)})});
// 헷갈리는 짝(뜻이 거의 같거나, 큰 갈래와 그 안의 것, 그림이 비슷한 것): 같은 묶음의 단어는 서로의 오답 보기로 나오지 않는다
// (예: '큰'을 물을 때 huge가 오답 보기에 나오면 정답이 둘처럼 보임). tools/check-content.js가 모든 단어의 오답 보기를 검사한다
const SYN=`big huge tall|small tiny|old ancient|new modern|hard difficult|easy|light bright|dark night|same similar|different difference
amazing wonderful special|terrible dangerous danger|kind friendly gentle generous polite|clever wise|happy smile laugh excited cheerful calm
sad cry lonely|scared surprised worried|sleep tired bored|angry|quiet calm secret whisper|shout loud announce
look eye observe examine investigate find notice research discover|think idea dream believe imagine|create build design invention inventor
collect gather|divide share|arrive come enter return|leave go exit|start|finish stop goal race win medal|fact truth|nation country|rule law
skill talent|travel journey vacation adventure explore|protect save rescue|reuse reduce recycle trash waste|describe explain express|decide choose
improve practice|repair|leader king queen prince princess president|author write|musician singer music sing|athlete player team
sea ocean water wave|earth world planet space|star meteor comet constellation space galaxy|moon moonlight night|sun sunny sunlight hot sunrise sunset morning
rain rainy umbrella storm lightning|cloud cloudy|snow snowy winter cold ice freeze|fire hot volcano|smoke windy wind tornado
forest tree|grass leaf fall|seed plant|flower spring|beach island|bank museum|hotel hospital|store market post office|city night sunset bridge apartment
car taxi drive police car van|train subway tram|bike ride motorcycle scooter|boat ship canoe|airplane helicopter
hand wave finger clap|mouth tongue|bird eagle parrot peacock flamingo swan owl penguin duck chicken|fish shark|bug worm beetle insect ladybug ant bee butterfly mosquito spider
fruit apple banana grape strawberry orange lemon peach cherry watermelon pear pineapple kiwi melon mango coconut
vegetable carrot potato tomato onion cucumber broccoli eggplant garlic corn pepper bean mushroom
cake birthday party festival celebrate gift|candy sweet chocolate|egg cook|milk cup juice water|noodle soup spaghetti|meat bone|bread pancake sandwich
book read notebook|paper list letter|paint picture crayon artist|chart graph data|medicine vaccine sick health|germ virus cell
weight heavy mass measure|temperature thermometer|battery electricity energy|robot machine|experiment science laboratory|rocket launch spaceship|UFO alien spaceship
coin money treasure price|clean wash soap|tool hammer|child boy girl baby|man adult dad boy|woman mom girl|house apartment`;
const SYN_OF={};SYN.split(/[|\n]/).forEach((g,i)=>{
 // 두 낱말 단어(post office, police car 등)를 살리기 위해 실제 단어 목록에서 가장 긴 것부터 찾는다
 let rest=' '+g.trim()+' ';const found=[];words.slice().sort((a,b)=>b.word.length-a.word.length).forEach(w=>{const k=' '+w.word+' ';if(rest.includes(k)){found.push(w.id);rest=rest.replace(k,' ')}});
 found.forEach(id=>{(SYN_OF[id]=SYN_OF[id]||new Set()).add(i)})});
words.forEach(w=>{w.syn=SYN_OF[w.id]?[...SYN_OF[w.id]]:[]});
(window.LEARN_DATA=window.LEARN_DATA||{}).english={words,dupes,TARGET:{6:150,7:250,8:400,9:650,10:1000}};
})();
