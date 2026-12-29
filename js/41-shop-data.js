// Game-balancing values, not manufacturer specifications. Legacy item IDs are retained.
const groups = [
 ['mormyshka','Мормышечная','light', ['U1','M1','MX1','M2','MX2','M9','M3','MX3','M10','M4','M11','M5'], ['Lucky John Ice Ecorod','Salmo FIN 28','Salmo FIN 32','Lucky John LDR 36','Lucky John LDR 40','Lucky John LDR 44','Fisherman Ice Rod Mini','Salmo Handy Ice Rod','Salmo SPORT 23','Lucky John MORMAX','Artuda Банджо','Artuda Люкс'], [0,450,780,1200,1750,2500,3400,4500,5800,7500,9500,12000],1.2,5.5, .6,3.8,5,10],
 ['bezmotyl','Безмотыльная','light',['B8','B9','UX1','U2','B10','UX2','U3','B11','UX3','U4','B12','U5'],['Пирс СКП 55','Lucky John TIPPA','Lucky John SHAKER','Lucky John ERGO','Artuda BL1','Artuda BL2','Artuda BL3','Artuda BL4','Artuda Трио S','Artuda Двустволка Мини','Artuda Двустволка','Artuda Вечка'],[500,950,1550,2300,3200,4400,5900,7600,9600,11800,14300,17000],1.5,6.8,.85,4.7,6,10],
 ['predator','Хищная','versatile',['P1','PX1','P9','P2','PX2','P10','P3','PX3','P11','P4','P12','P13','P5'],['Salmo UNI 50','Lucky John ICE JIG Light','Lucky John ICE JIG Medium','Lucky John TRAVEL Hard','Salmo Diamond Perch Tele','Lucky John C-Tech Jig Light','Salmo Elite Perch','Lucky John C-Tech Perch Soft','Lucky John C-Tech Perch Long','Lucky John C-Tech Perch','Lucky John C-Tech Pike & Perch','Lucky John C-Tech Pike','Lucky John X-Tech Perchix'],[900,1500,2300,3300,4600,6100,7800,9700,11800,14000,16500,19000,22000],3,12,1.8,9,4,9],
 ['heavy','Тяжёлая хищная','heavy',['S1','SX1','H9','S2','SX2','H10','S3','SX3','H11','S4','H12','H13','S5'],['Salmo Ice Zander','Lucky John C-Tech Zander Stick','Lucky John C-Tech Viking','Lucky John F-Tech Heavy','Lucky John VIB II M','Lucky John VIB II H','Lucky John Zander HT 52','Lucky John Zander HT 64','Lucky John VIB Duet','Salmo Elite VIB XH 95','Narval Frost Ice Rod Gen.3 MH','Narval Frost Ice Rod Gen.3 H','Narval Frost Ice Rod Gen.3 ExH'],[1800,2900,4200,5800,7700,9800,12100,14500,17000,19500,22000,25000,28000],5,16,3,17,3,8]
];
export const ALL_RODS = groups.flatMap(([cat,purpose,action,ids,names,prices,min,max,cmin,cmax,smin,smax])=>ids.map((id,i)=>{
 const f=i/(ids.length-1), round=n=>Math.round(n*10)/10;
 const maxLine=round(min+(max-min)*f), comfort=round(cmin+(cmax-cmin)*f), sens=round(smin+(smax-smin)*f);
 return {id,cat,action,name:names[i],price:prices[i],tier:1+Math.floor(f*4),maxLine,comfort,sens,hookWindow:round(1.1+sens*.095),
 desc:purpose+' удочка. Игровая нагрузка до '+maxLine+' кгс; комфортный вес рыбы '+comfort+' кг. '+(action==='light'?'Лучше работает с лёгкими приманками.':action==='heavy'?'Лучше работает с тяжёлыми приманками и крупной рыбой.':'Для средней огрузки и активного хищника.')};
}));
export const REELS = Array.from({length:18},(_,i)=>{
 const f=i/17, maxDrag=Math.round((1+15*f)*10)/10, speed=Math.round((1+f*.65)*100)/100;
 return {id:'reel-'+i,slot:'reel',name:['Инерционная','Проводочная','Безынерционная'][Math.floor(i/6)]+' '+(i%6+1)+' · '+maxDrag+' кгс',price:i?Math.round((180+f*f*11200)/10)*10:0,maxDrag,speed,category:i<6?'light':i<12?'medium':'heavy',description:'Рабочая нагрузка '+maxDrag+' кгс. Скорость подъёма ×'+speed+'. Слишком слабая катушка ограничивает прочность всей оснастки.'};
});
export const SINKERS = [.2,.4,.6,.8,1,1.5,2,3,4,6,8,12].map((weight,i)=>({id:'sinker-'+i,slot:'sinker',name:'Грузило '+weight+' г',weight,price:i?50+i*i*10:0,category:weight<=1?'light':'heavy',description:'Огрузка для натуральной наживки. Масса '+weight+' г. Ускоряет погружение, но тяжёлая огрузка снижает чувствительность.'}));
export const EXTRA_LINES = Array.from({length:14},(_,i)=>{
 const material=i<7?'Флюорокарбон':'Плетёный шнур', n=i%7, diameter=+( .10+n*.045).toFixed(2), strength=+( (i<7?1.5:3.2)+n*(i<7?1.33:2.13)).toFixed(1);
 return {id:'pro-line-'+i,slot:'line',name:material+' '+diameter+' мм',price:Math.round((650+i*i*47)/10)*10,diameter,strength,limit:Math.min(.085,.012+strength*.004),color:0x859e9e,material};
});
export const EXTRA_HOOKS=[['hook-4',4,1.55,420],['hook-2',2,1.7,550],['hook-1',1,1.85,680],['hook-20',20,.54,120],['hook-22',22,.46,160]].map(([id,n,size,price])=>({id,slot:'hook',name:'Усиленный крючок №'+n,price,size}));
export const EXTRA_BAITS=[
 ['maggot','Опарыш',65,10,'hook-16',{roach:30,bleak:25,dace:20,rudd:15,'silver-bream':10}],
 ['dough','Тесто',45,10,'hook-14',{crucian:35,bream:25,roach:25,'silver-bream':15}],
 ['larva','Личинка ручейника',95,8,'hook-14',{whitefish:24,dace:28,chub:20,ide:18,perch:10}],
 ['fish-cut','Рыбная нарезка',90,6,'hook-8',{burbot:34,zander:20,berch:26,perch:20}],
 ['shrimp','Креветка',125,6,'hook-12',{whitefish:35,ide:25,bream:20,perch:20}],
 ['corn','Кукуруза',65,10,'hook-12',{crucian:40,ide:30,bream:20,rudd:10}]
].map(([id,name,price,quantity,hook,targets])=>({id,name,slot:'supply',price,quantity,hook,targets,color:0xbb9470,description:quantity+' порций. Расходуется при забросе; подбери крючок '+hook.replace('hook-','№')+'.'}));
export const EXTRA_LURES=[
 ['ant','Муравей',.25,'drop',210,{roach:45,ruff:30,bleak:25}],
 ['nymph','Нимфа',.45,'uralka',320,{dace:35,rudd:40,roach:25}],
 ['goat','Коза',.65,'devil',410,{bream:35,ide:35,'silver-bream':30}],
 ['banana','Банан',.9,'uralka',490,{perch:45,roach:35,chub:20}],
 ['ball','Дробинка',.15,'drop',260,{bleak:60,roach:25,ruff:15}],
 ['cone','Конус',1.8,'devil',760,{bream:45,ide:30,crucian:25}],
 ['spoon-nail','Гвоздик',3.5,'spoon',920,{perch:60,berch:30,chub:10}],
 ['spoon-tri','Трёхгранка',8,'spoon',1600,{zander:41,berch:36,pike:5,perch:18}],
 ['spoon-cast','Кастмастер',5,'spoon',1150,{whitefish:50,chub:30,perch:20}],
 ['spoon-deep','Пилькер',16,'spoon',2600,{zander:40,berch:32,pike:10,perch:18}],
 ['balance-small','Балансир 25 мм',2.5,'balance',850,{perch:75,berch:25}],
 ['balance-wide','Балансир 50 мм',10,'balance',2200,{pike:34,zander:25,perch:29,berch:12}],
 ['balance-long','Балансир 75 мм',22,'balance',3400,{pike:46,zander:24,berch:17,perch:13}],
 ['balance-slim','Балансир 40 мм',5,'balance',1500,{berch:45,perch:40,zander:15}]
].map(([id,name,weight,shape,price,targets])=>({id,name,weight,shape,price,targets,slot:'lure',profile:weight<3?'light':weight<9?'medium':'heavy',color:0x999d9f}));
export const COLORS=[['silver','Серебро',0xc3cbd1,'clear'],['gold','Золото',0xd1ad47,'cloud'],['copper','Медь',0xb87948,'cloud'],['black','Чёрный',0x25282b,'clear'],['chartreuse','Салатовый',0xa8c83c,'cloud'],['red','Красный',0xb84439,'cloud'],['glow','Светонакопительный',0xdbe8da,'dark']];
