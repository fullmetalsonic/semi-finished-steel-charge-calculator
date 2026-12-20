// Invented rows only.
const row=c=>[...c,...Array(24-c.length).fill("")].join("\t");
const line=(n,lot,spec,g,h)=>row(["","",lot,spec,"","",g,h,n,"unused-private-value"]);
const sample=[row(["가상 연습 장표"]),row(["편성 일시 예시"]),row(["번호","치수","Lot번호","규격약호","항목1","항목2","본수","편성본수",'"장입\n순서"']),
  line(51,"DEMO-01","가상-A",33,7),line(53,"DEMO-02","가상-A",28,3),line(52,"DEMO-02","가상-A",20,100),
  line(54,"DEMO-04","가상-B",60,99),line(55,"DEMO-05","가상-C",12,22),row(["합계","","","","","","153"])].join("\r\n");
module.exports={sample,line};
