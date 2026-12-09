const ndma='https://ndma.gov.mv/en';
const police='https://www.police.gov.mv/contact';
const directory='https://www.police.gov.mv/important-contacts';
const hushiyaaru='https://hushiyaaru.mv/en/page/emergency-contacts-every-maldivian-should-save-en';

export const emergencyContacts = [
  {name:'National Emergency',number:'911',group:'Emergency response',detail:'Immediate danger or urgent assistance',source:police,issuer:'Maldives Police Service'},
  {name:'Fire and Rescue',number:'118',group:'Emergency response',detail:'Fire, rescue and hazardous incidents',source:ndma,issuer:'NDMA'},
  {name:'Coast Guard',number:'191',group:'Emergency response',detail:'Distress at sea and missing vessels',source:ndma,issuer:'NDMA'},
  {name:'National Ambulance Service',number:'100',group:'Emergency response',detail:'National ambulance line listed by NDMA',source:ndma,issuer:'NDMA'},
  {name:'Disaster Management',number:'115',group:'Emergency response',detail:'Disaster reporting and coordination',source:ndma,issuer:'NDMA'},
  {name:'Police Service',number:'119',group:'Emergency response',detail:'Police line listed in the national disaster directory',source:ndma,issuer:'NDMA'},
  {name:'IGMH Ambulance',number:'102',group:'Greater Malé medical',detail:'Ambulance service in Greater Malé',source:hushiyaaru,issuer:'Hushiyaaru'},
  {name:'ADK Hospital Emergency',number:'1440',group:'Greater Malé medical',detail:'24-hour hospital emergency line',source:hushiyaaru,issuer:'Hushiyaaru'},
  {name:'Hulhumalé Hospital',number:'+960 335 0037',group:'Greater Malé medical',detail:'Hospital contact for Hulhumalé',source:directory,issuer:'Maldives Police directory'},
  {name:'Tourist Police',number:'1478',group:'Support and local services',detail:'Assistance for visitors to the Maldives',source:directory,issuer:'Maldives Police directory'},
  {name:'Maldivian Red Crescent',number:'1425',group:'Support and local services',detail:'Humanitarian services',source:ndma,issuer:'NDMA'},
  {name:'Health Protection Agency',number:'1676',group:'Support and local services',detail:'Public health concerns',source:directory,issuer:'Maldives Police directory'},
  {name:'Child Helpline',number:'1412',group:'Support and local services',detail:'Child protection and welfare',source:directory,issuer:'Maldives Police directory'},
];
export const callUrl=(number:string)=>'tel:'+number.replace(/[^0-9+]/g,'');
