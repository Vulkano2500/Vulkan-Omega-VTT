function healthState(current,max){
 if(!Number.isFinite(current)||!Number.isFinite(max)||max<=0)return 'Sin datos de salud';
 if(current<=0)return 'Fuera de combate';
 const percent=current/max*100;
 if(percent>=100)return 'Sin Heridas';
 if(percent>=90)return 'Pequeñas heridas';
 if(percent>=80)return 'Rasguños';
 if(percent>=60)return 'Herido';
 if(percent>=40)return 'Debilitado';
 if(percent>=20)return 'Débil';
 return 'Moribundo';
}
function healthInfo(sheet,canControl){
 const hp=sheet.hp_current??null,maxHp=sheet.hp_max??null,tempHp=sheet.hp_temp??0;
 return canControl?{hp,maxHp,tempHp}:{healthState:healthState(hp,maxHp)};
}
module.exports={healthState,healthInfo};
