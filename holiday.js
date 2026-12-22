"use strict";
(()=>{
 const start = Date.parse("2026-12-22T00:00:00+03:00");
 const newYear = Date.parse("2027-01-01T00:00:00+03:00");
 const end = Date.parse("2027-01-12T00:00:00+03:00");
 function update(){
   const now = Date.now(),active=now>=start && now<end;
   document.documentElement.classList.toggle("festive",active);
   const greeting=document.getElementById("holiday-message");
   if(greeting && active)greeting.textContent=now<newYear?"С наступающим Новым годом!":"С Новым годом!";
 }
 update();
 window.setInterval(update,30000);
 window.addEventListener("pageshow",update);
 document.addEventListener("visibilitychange",update);
})();
