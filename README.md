v297 raftaar + ghalat khaali screen + Daily Sales label
(2026-12-22, 8400 bill ke baad har screen slow, Loading,
Top Selling 0, Accounts offline zero, BD22371... kata
hua, scroll par dohari likhai): saari bhaari report
query SQL filter/aggregate par, bills/lines sirf zaroori,
database index, server read cache 15 second (naya bill
aate hi cache saaf), gzip. Phone par cached screen foran
khulti hai aur peeche fresh data aata hai; login ke baad
baaki screens peeche preload hoti hain; internet ho aur
server slow ho to jhooti zero screen nahi aati. Daily
Sales chart neeche, BD label poora aur title se alag.
Bari raqam kata nahi, poori dikhti hai. v296 ke blur/
kampna/Pending sync/auto-refresh fix shaamil. Menu 149,
drawer/settings band waisay hi. Service worker v82.
Local 8400 bill test: Manager/Accounts/Branch/Store
login aur dashboard sab 200, Top Selling qty 11208,
sales BD19740.000 local, bills 8400, menu 149/18.
Live link par kuch nahi dala, live data nahi chhua.
Free server so kar uthay to pehli dafa phir bhi dair
lag sakti hai; asal iPhone verdict baaki hai.

v296 Dashboard dhundla/kampna + Pending sync patti +
khud taaza (2026-12-22, owner video 08:42: upar wala
hissa dhundla, poori screen kamp rahi hai; "Pending
sync: 4 saved on this device" wali patti yahan nahi
aani chahiye; branch bill manager mein refresh ke
bagair khud aana chahiye): Manager header/Search poora
solid safed, backdrop blur/fade band, bhaari saaye aur
fade animation band taake scroll par screen na kampe
aur likhai dohari na dikhe. Pending sync wali patti
hata di (chota Sync nishan waisa hi hai; offline wali
patti sirf internet band honay par aati hai). Manager
Dashboard har 5 second mein khud taaza hota hai,
peeche khula ho tab bhi (pehle 15 second tha).
Menu 149, drawer, demo logins/codes, baaki har
setting waisi hi band. Service worker v81. Local
aazmaya: menu 149/18, header safed blur none, Pending
sync patti nahi aayi, Dashboard khula rakh kar branch
bill banaya to bina refresh BD 1.700 / Total Orders 1
khud aa gaya; phone+PC tasveer scroll karke li.
Live link par builder ne kuch nahi dala, live data
(8400 test bill) nahi chhua — package tayyar hai,
daalna parent ka kaam hai, user ke kehne par hi.
Asal iPhone par kampna abhi unverified hai. Demo
logins/codes screen par hain (user ki checking ke
liye); manager ko bhejne / asal istemal se pehle
replace/remove lazmi hai.

v295 branch login fix (2026-12-22, user tasveer: Zallaq
Branch Login par laal "Invalid input", demo login sahi
tha): asal wajah PostgreSQL sum() hai — woh shift ki
sale ka kul number nahi, lafzon mein deta hai ("1700"),
aur branch login jawab ki shakal jaanch (shiftSalesFils
number) us par "Invalid input" de kar login band kar
deti thi. Cash In ho chuka ho (shift khula) tab hi ye
hota tha; Owner/Manager login is liye chalta raha.
Fix sirf yehi: shift sale kul aur bill ginti Number
bana kar jaati hai (actions.ts + actions-pg.ts dono,
taake SQLite/PG shakal ek jaisi rahe). Menu 149, drawer,
demo logins/codes, baaki har setting waisi hi band.
Service worker v80. Local PostgreSQL (PGlite) par
aazmaya: Cash In + paid bill ke baad v294 branch login
422 "Invalid input" (shift.shiftSalesFils), v295 wohi
login kamyab, shift sale sahi. Live link par builder ne
kuch nahi dala — package tayyar hai, daalna parent ka
kaam hai, user ke kehne par hi. Asal iPhone par abhi
unverified hai. Demo logins/codes screen par hain
(user ki checking ke liye); manager ko bhejne / asal
istemal se pehle replace/remove lazmi hai.

v294 data PostgreSQL par (2026-12-22, owner order:
"PostgreSQL mjy pos ka data base y chia" — muft wala
tareeqa, kharcha bilkul nahi): package ab data server
ke bahar PostgreSQL database mein rakh sakta hai.
Render free soye, uthay, restart ho ya naya package
lage, data PostgreSQL mein waisa hi rehta hai, server
ki mitne wali file istemal hi nahi hoti. Menu 149,
v292 Sync fix, drawer gehra rang, demo logins/codes —
sab waisay hi, sirf data ki jagah badli hai. Purana
v293 wala Turso tareeqa ab istemal nahi karna; neeche
us ki purani baat sirf tareekh ke liye hai.

Muft PostgreSQL kahan se mile ga: Neon (neon.tech)
ka Free plan. Card nahi lagta. Agar kahin card ya
paisay wala option aaye to wahan ruk jana, woh nahi
lena. Render ka apna free PostgreSQL mat lena — woh
kuch din baad khatam ho jata hai, data ja sakta hai.
Neon par data rehta hai; khaali betha database so
jata hai lekin jaagne par data waisa hi milta hai,
pehli darkhwast par chand second lag sakte hain.

User ke haath ka kaam (ye builder nahi kar sakta,
account aur chabi user ki apni honi chahiye):
1. neon.tech par muft account banao (card wala option
   bilkul nahi lena).
2. Ek naya project banao, naam lofty-pos. Ilaqa
   Europe / Frankfurt ke qareeb wala chunna agar mile,
   taake jawab tez aaye. PostgreSQL ka jo version
   pehle se chuna aaye wohi rehne do.
3. Project mein Connect wala hissa kholo aur
   connection string copy karo (postgres:// se shuru
   hoti hai, pooled wala mile to wohi lena). Is string
   mein password hai — ye chabi hai. Chat, screenshot
   ya kisi ko kabhi nahi bhejni.
4. Pehle purana backup download kar lo (Owner/Manager
   > backup), phir ye setting lagao: nayi PostgreSQL
   jagah khaali shuru hoti hai, purani file wali sale
   khud udhar nahi jaati. Phone par pari pending
   kataar naye version ke khulne par khud sync ho jati
   hai; baaki purana data backup restore se wapas aata
   hai. Sahi waqt chun kar lagana, bheed walay waqt
   nahi.
5. Render par lofty-donut-pos service ke Environment
   mein ek cheez daalo: naam DATABASE_URL, value woh
   connection string. Save karne par service dobara
   chalegi. (Package link par daalna alag faisla hai;
   builder ne live link par kuch nahi dala.)
6. Lagane ke baad /healthz kholo: data:"persistent"
   aur database:"postgresql" aana chahiye.
   data:"temporary-file" aaye to setting lagi hi nahi,
   sale abhi bhi mitne wali file par hai.
7. Menu 149 cheezain dikhni chahiyein. Purana data
   chahiye to backup restore karo. Phir Cash In karke
   ek test bill banao, kuch dair baad dobara khol kar
   dekho bill waisa hi hai — ye asal pakki jaanch hai.
DATABASE_URL galat shakal mein ho to server shuru hi
nahi hota aur saaf galti likhta hai, taake galat
setting par sale chup chaap mitne wali file par na
jaye. DATABASE_URL bilkul na ho to purana checking
wala tareeqa chalta hai (data file mein, restart par
mit sakta hai) — asal sale ke liye woh nahi hai.
Aazmaya: PostgreSQL wali shakal ke saaray table (33),
bandishain aur bill/Cash walay jumlay bana kar check
kiye, server nakli jod ke saath chala kar healthz
data:"persistent" database:"postgresql" dekha, galat
DATABASE_URL par server saaf galti ke saath ruka.
Asal Neon account par abhi unverified hai kyunke
account user ko banana hai — oopar wala test bill
wala qadam hi asal pakki jaanch hoga. Demo logins/
codes aur My Account plain codes user ki checking ke
liye waisay hi hain; manager ko bhejne / asal istemal
se pehle replace/remove lazmi hai.

v293 data alag pakki jagah (2026-12-22, owner order:
server so kar uthay to sale gayab na ho, paisay wala
kuch nahi, kharcha bilkul nahi): package ab data
server ke bahar Turso ki muft SQLite database mein
rakh sakta hai — wohi SQLite, menu 149, bill, Cash
In/Out sab kaam waisay hi. Render free soye, uthay,
restart ho ya naya package lage, data Turso mein
waisa hi rehta hai, server ki mitne wali file istemal
hi nahi hoti. Turso Free $0, card nahi chahiye
(2026-12-22 ko un ki pricing par dekha: 5 GB jagah,
mahinay mein 500 million rows read, 10 million rows
written; had cross ho to database ruk jati hai, paisay
nahi kat-te kyunke card hi nahi — lekin rukna bhi
masla hai, is liye backup phir bhi lazmi hai, aur
bohat zyada bill hon to 5 GB ek din bhar sakti hai).

User ke haath ka kaam (ye builder nahi kar sakta,
account user ka apna hona chahiye):
1. turso.tech par muft account banao (card wala
   option bilkul nahi lena).
2. Ek database banao, naam lofty-pos, ilaqa Frankfurt
   ke qareeb wala (Europe) chunna taake jawab tez aaye.
3. Us database ka URL (libsql:// se shuru) aur auth
   token banao/copy karo. Token chabi hai — chat,
   screenshot ya kisi ko kabhi nahi bhejna.
4. Render par lofty-donut-pos service ke Environment
   mein do cheezein daalo: TURSO_DATABASE_URL mein
   woh URL, TURSO_AUTH_TOKEN mein woh token. Save
   karne par service dobara chalegi.
5. Pehle purana backup download kar lo (Owner/Manager
   > backup), phir ye setting lagao: nayi pakki jagah
   khaali shuru hoti hai, purani file wali sale khud
   udhar nahi jaati. Phone par pari pending kataar
   naye version ke khulne par khud sync ho jati hai;
   baaki purana data backup restore se wapas aata hai.
   Sahi waqt chun kar lagana, bheed walay waqt nahi.
6. Lagane ke baad /healthz par data:"persistent"
   aana chahiye. data:"temporary-file" aaye to setting
   lagi hi nahi, sale abhi bhi mitne wali file par hai.
Ek setting ho aur dusri na ho to server shuru hi
nahi hota aur saaf galti likhta hai, taake aadhi
setting par sale chup chaap mitne wali file par na
jaye. Dono na hon to purana checking wala tareeqa
chalta hai (data file mein, restart par mit sakta
hai) — asal sale ke liye woh nahi hai.
Aazmaya: pakki jagah walay rastay se Cash In + bill
500001 bana, server band karke dobara khola, bill
waisa hi mila, menu 149/18; bina setting purana
rasta chala; aadhi setting par server saaf galti ke
saath ruka. Asal Turso account par abhi unverified
hai kyunke account user ko banana hai. Live link par
builder ne kuch nahi dala.

v293 (2026-12-22): User ki tasveer (03:27) — pehli
screen ke teen lakeeron walay menu (Lofty POS,
Owner / Manager, Branch Login, Accounts, Store
Keeper, Install App) mein hara rang beech aur neeche
halka/safed ho raha tha, Install App parha nahi ja
raha tha. Wajah: pehli screen par --panel safed hai
aur drawer ke gradient ka beech wala rang wohi tha.
Fix sirf yehi: drawer/sidebar (.manager-drawer +
.manager-sidebar, login menu, Owner/Manager,
Accounts, Store Keeper sab yehi istemal karte hain)
ka peeche wala rang ab upar se neeche ek hi gehra
chuna hua theme rang (--side-mid) hai — koi halka/
safed fade nahi, har theme mein gehra, saari likhai
aur nishan, khaas kar Install App, saaf parhe jate
hain. Options, tarteeb, naam, layout sab waisay hi;
koi nayi likhai ya option nahi. v292 Sync/sale fix,
menu 149 cheezain / 18 category, demo logins/codes
sab waisay hi. Service worker v79. Band wali jaanch
mein v293 drawer rang ke check band hain (halka rang
wapas aaye to jaanch fail hoti hai, aazma kar dekha).
Phone aur computer dono par menu ke saaray option
khol band karke aazmaye, tasveerein
lofty-phone-drawer-full-colour-v293.png aur
lofty-pc-drawer-full-colour-v293.png. Live link par
builder ne kuch nahi dala — package tayyar hai,
daalna parent ka kaam hai. Asal iPhone par abhi
unverified hai. Demo logins/codes aur My Account
plain codes user ki checking ke liye waisay hi hain;
manager ko bhejne / asal istemal se pehle
replace/remove lazmi hai.

v292 (2026-12-22): User ki tasveerein — v291 khulne ke
baad bhi RIF ke bill (21 Dec 07:52/07:53) "Server
refused: Invalid input" aur phir "Waiting" mein atke
thay, Sync dabane par bhi nahi gaye. Asal wajah mili:
mehfooz copy (journal) se wapas aayi entry ka token
khaali hota hai (copy mein token rakha hi nahi jata),
server ki shakal jaanch khaali token par "Invalid
input" keh deti thi, login wali galti aati hi nahi
thi, is liye maujooda login se dobara bhejne wala
rasta chalta hi nahi tha. Fix: khaali token pehli
koshish mein maujooda login se bhar jata hai (koi
login na ho to entry Waiting rehti hai, failed nahi),
"Invalid input" par baaki login bhi ek ek karke
jaate hain, purani entry ki shakal (float fils, lamba
naam/note, ghayab note/discount) theek ho kar jaati
hai, pehchan (clientRef) waisi hi — bill do baar save
kabhi nahi, sale ek hi dafa wapas. Server par khaali
token ab saaf "login has expired" deta hai, "Invalid
input" nahi; khaali/galat token par koi kaam save
nahi hota. Service worker v78. Menu 149, baaki sab
waisa hi. Live link par builder ne kuch nahi dala —
package tayyar hai, daalna parent ka kaam hai. Phone
par atki kataar naye version ke khulne par khud saaf
honi chahiye; asal iPhone par abhi unverified hai.
Demo logins/codes aur My Account plain codes user ki
checking ke liye waisay hi hain; manager ko bhejne /
asal istemal se pehle replace/remove lazmi hai.

v291 (2026-12-22): User ne kaha "Haan, ab link par daal
do" — ye package link par daalne ke liye tayyar hai.
Is mein v290 wala kaam aur Sync atka / sale gayab wala
fix dono hain. Menu 149, baaki sab waisa hi.
(1) v290: Cash Out par internet band wala dabba nahi
dikhta; internet band mein bana bill poori sale mein
dikhta hai (Cash Out kul, Details PENDING bill, Home
ginti), ek hi dafa, sync ke baad dohra nahi; chauraai
(landscape) mein Cash In aur Cash Out pooray dikhte
hain, naam nahi kat-te, ginti walay dabay baray hain —
phone aur computer dono par. (2) Sync fix: ek atki
entry ab baaki bill nahi rokti, bill chaar-chaar saath
jaate hain, ek entry par jawab na aaye to baaki sale
jaati hai, Manager dashboard khulne par bhi mehfooz
copy khud wapas jaati hai, teen din se purana offline
short/over Cash Out ab save hota hai (had 31 din), Pay
Later settle Manager login se bhi sync hota hai. Phone
par pari purani pending kataar (Sync 69 wali) naye
version ke khulne par khud sync hogi, kuch mitaya nahi
gaya. Service worker v77, taake phone purani copy na
pakray. Band wali jaanch sab PASS (v290 ke 9 aur Sync
ke 8 check samet, menu 149). Package server chala kar
aazmaya: sehat jawab, pehla page, Riffa login, menu
149 cheezain / 18 category, Cash In ke baghair bill
"Cash In first" par ruka.
Sach: asal iPhone par 69 wali kataar ka khud saaf hona
tab hi pakka hoga jab naya version us phone par khulay
ga — abhi unverified hai. Demo logins/codes screen par
hain aur My Account code/password plain dikhata hai
(user ki checking ke liye); manager ko bhejne / asal
istemal se pehle replace/remove lazmi hai. Free server
sone par data zero ho sakta hai (device copy wapas
laati hai; pakka hal paid server/database hai).

v290 (2026-12-21): User ne tasveerein bhej kar kaha Cash
Out dabane par internet band wala dabba dikhta hai, internet
band mein bana bill sale mein nahi dikhta, aur chauraai
(landscape) mein Cash Out aur Cash In acha nahi lagta —
naam kat-te hain, ginti walay dabay chhotay hain, Cash In
mein beech mein khaali jagah bohat hai. Sab theek karke
band kiya, band wali jaanch sab PASS. Menu 149 waisa hi,
baaki sab waisa hi, live link par kuch nahi dala.
(1) Cash Out par internet band wala dabba ab nahi dikhta.
Cash In aur Home par pehle jaisa hi hai, Sync waisa hi,
bill kataar mein save ho kar internet aane par khud
bhejta hai. (2) Internet band mein bana bill poori sale
mein dikhta hai: Cash Out ke payment kul, Details
(PENDING bill), Cashless Total, Final, Bills, Home ki
ginti — sab mein, ek hi dafa, dohra nahi. Internet par
bill bante hi sale wali device copy taaza ho jati hai,
phir internet band ho to online wali sale bhi poori
dikhti hai aur band wala bill us ke oopar jud jata hai.
Internet wapas aa kar sync ho jaye to kul wohi rehta
hai, dohra nahi hota. Cash ka kul aur TOTAL SALES pehle
ki tarah Finish se pehle nahi dikhta. (3) Chauraai mein
Cash Out poora dikhta hai: naam nahi kat-te, likhai
aadhi nahi, ginti walay dabay oonchay aur baray,
Cancel/Finish poora — leta phone aur chhoti computer
screen dono par. (4) Chauraai mein Cash In acha lagta
hai: note/sikkay do hisso mein, beech ki khaali jagah
khatam, ginti walay dabay baray aur pooray, likhai bari
aur poori — phone aur computer dono par. Seedhi screen
waisi hi hai.
Aazmaya: jaanch walay server par Cash In, internet par
Card bill BD 0.700, phir internet band karke Card bill
BD 0.700 — band mein Cash Out par Card kul 1.400,
Cashless Total 1.400, Details mein PENDING bill, internet
band wala dabba nahi. Internet wapas aane par sync ke
baad bhi kul 1.400 hi raha. Tasveerein phone seedha,
phone leta (bara aur chhota), computer aur chhoti
computer screen par bana kar dekheen. Asal iPhone par
airplane mode wali jaanch abhi baaki hai, woh user ke
phone par hi pakki hogi.

v289 (2026-12-21): User ne kaha ek ek karke sab theek
karo, poora check karke batao jab tayyar ho. Ek ek karke
check kiya, jo galti mili theek karke band ki, band wali
jaanch sab PASS. Menu 149 waisa hi, baaki sab waisa hi,
live link par kuch nahi dala.
Galtiyan jo mileen aur band keen: (1) bohat purani ghalat
tareekh (saal 0202 jaisi) kharcha/waste/refund/haazri/
inventory mein save ho jati thi aur report mein ghayab
rehti thi — ab 2020 se pehle ki tareekh saaf galti ke
saath rukti hai. (2) khaali jagah zyada likhne se wohi
category/item/branch dohra ban jata tha — ab dohra naam
rukta hai, naam saaf karke save hota hai. (3) mitaye hue
On Account aur Other payment method dobara ban sakte thay
— ab nahi bante. (4) Running Order do jagah se ek saath
settle ho to bill number/payment badal sakta tha — ab ek
hi dafa settle, doosra wohi paid bill le jaata hai.
(5) bheja hua samaan aur Purchase Received do dafa confirm
ho to ginti do dafa badh sakti thi — ab ek hi dafa.
(6) samaan ki ginti purani parh kar likhi jati thi, do
jagah se ek saath badalne par ek tabdeeli ghayab ho sakti
thi, godam se zyada samaan bhej sakte thay — ab ginti
database ke andar badhti/ghat-ti hai, zero se neeche
kabhi nahi, zyada bhejna rukta hai aur nikli ginti wapas
aa jati hai. (7) Staff Check-In mein haath se likha naam
staff fehrist walay banday se alag line bana deta tha aur
bheed wali branch mein dohra Punch In ban sakta tha — ab
wohi ek banda, dohra Punch In rukta hai. (8) refund ki
tareekh bill se pehle ho sakti thi — ab rukti hai, aur
hindsay walay branch code wala bill bhi pakda jata hai.
(9) fehrist ki had se ginti kam dikhti thi: Running
Orders 100 se zyada hon to purana ghayab, Pickup ginti,
aaj ke Cash In/Out entry hisaab, khabron mein Void/
Cancelled/Running/Waste/Expenses ginti — ab poori ginti.
(10) manager ki mana ki hui approval baad wali haan se
wapas zinda ho sakti thi — ab nahi. (11) Cash In aur
Cash Out do jagah se ek saath dabay to dohra ban sakta
tha — ab ek shift mein ek hi, backup wapas laane par
purani parchi nayi shift band nahi karti.
Sandbox mein aazmaya: dohra category naam ruka, purani
tareekh ruki, On Account ruka, doosra Cash In ruka,
Running Order doosra settle wohi bill/payment, refund
purani tareekh ruki, doosra Cash Out ruka, stock ginti
zero par ruki, manual naam par dohra Punch In ruka.
Phone aur computer dono par Manager dashboard wohi data
(BD 61.350, 7 bills, khabar 3), koi console galti nahi,
phone par koi cheez bahar nahi nikli. Tasveerein:
lofty-phone-manager-v289.png, lofty-pc-manager-v289.png
(checking wali jagah ka data hai).
Sach: ye nahi keh sakta ke ab koi galti baaki nahi — har
check mein nayi mili hai, is check mein jo mileen woh
band keen. Manager ko abhi bhejna theek NAHI — demo
logins/codes screen par hain (user ki checking ke liye)
aur My Account current code/password plain dikhata hai.
Bhejne se pehle demo logins/codes replace/remove lazmi
hain, user ke kehne par hi hoga. Asal iPhone par der tak
band karke kholna, airplane-mode offline, asal printer
aur install abhi bhi BLOCKED / unverified hain. Live
link par kuch nahi dala; link par daalna user ke saaf
kehne par hi hoga.

v287 (2026-12-21): User ne waqt diya, poora POS theek
karo ke dobara galti na nikle, phir manager ko bhejoon
ga. Poora check: band wali fehrist sab PASS (v287 ke
naye band ke saath), 169 server actions, login ki rok
har kaam par, kataar wala har kaam ek hi dafa wala band,
paisay ka hisaab, phone par Manager dashboard aur
computer par wohi dashboard wohi data, koi console
galti nahi. Menu 149 waisa hi.
Jo galtiyan mileen theek karke pakka band: (1) backup
file mein code/password jaata tha (manager/accounts/
store/dukaan password, worker PIN, manzoori code, login
Gmail/phone) aur purani copy wapas daalne par purana
password wapas aa sakta tha — naya password kaam band,
manager bahar band ho sakta tha; screen bolti thi code/
password backup mein kabhi nahi hota, woh jhoot tha.
Ab backup mein code/password hai hi nahi, purani copy
wapas daalne par aaj ka code/password/Gmail waisa hi
rehta hai (sandbox mein aazmaya: purani copy mein nakli
purana password daal kar wapas daala, aaj ka login waisa
hi chala; nayi backup file mein password wala koi naam
nahi mila). Data file wala nishan bhi backup mein nahi
jaata aur wapas daalne par nahi badalta, warna device
ki mehfooz copy copy ke baad walay bill dobara la sakti
thi. (2) Pay Later settle khulay (Running) ya band
(void/cancelled) bill par bhi chal sakta tha aur us ka
paisay wala tareeqa khaali/badla ho sakta tha — ab sirf
paid Pay Later bill par hota hai, pehle se settle bill
par wohi jawab, kuch nahi hilta. (3) bohat lambi likhi
ginti database ki had se bahar jaa kar ajeeb galti deti
thi aur entry pending atak sakti thi — ab 10 lakh se
zyada ginti saaf galti ke saath rukti hai (sandbox mein
aazmaya). Service worker v75, koi nayi migration nahi,
koi data safaai nahi.
Manager ko bhejne ka sach: software ka kaam tayyar hai,
lekin abhi manager ko bhejna theek NAHI — demo logins/
codes screen par hain (user ki checking ke liye) aur My
Account current code/password plain dikhata hai; jo bhi
link khole woh andar ghus sakta hai. Bhejne se pehle
demo logins/codes replace/remove lazmi hain, asal login/
code set karne hain, user ke kehne par hi hoga. Live
link par kuch nahi daala — update tab hi hoga jab user
kahega. BLOCKED: asal iPhone, hawai jahaz wala band
internet, asal parchi wali machine — user ke phone/
dukaan par hi pakka hoga. "Saaray bugs khatam" ka dawa
nahi — jo check hua, jo mila, jo band kiya, wohi oopar
hai.

