'use strict';
function tripFare(meters,rate){
 if(!Number.isFinite(meters)||meters<=0||!['day','night'].includes(rate))return null;
 const units=Math.ceil(Math.max(0,meters-700)/140);
 return Math.round((8111+1167*units)*(rate==='night'?1.2:1));
}
function fareText(cents){
 return '$U '+(cents/100).toLocaleString('es-UY',{minimumFractionDigits:2,maximumFractionDigits:2});
}
function airportPickup(label,point){
 return /aeropuerto|carrasco internacional/i.test(label)||(point&&Math.abs(point[0]+34.839)<0.015&&Math.abs(point[1]+56.031)<0.02);
}
