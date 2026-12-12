const { pool, withTransaction } = require('../config/db');
const { hashSecret, encryptNationalId } = require('../utils/crypto');

const REAL_DEPARTMENTS = [
  ['AUTO', 'ช่างยนต์ และเครื่องกล', 'BOTH'],
  ['MACH', 'ช่างกลโรงงาน และเทคนิคการผลิต', 'BOTH'],
  ['WELD', 'ช่างเชื่อมโลหะ และตรวจสอบทดสอบงานเชื่อม', 'BOTH'],
  ['ELEC', 'ช่างไฟฟ้ากำลัง', 'BOTH'],
  ['ELTR', 'ช่างอิเล็กทรอนิกส์', 'BOTH'],
  ['COMP', 'ช่างเทคนิคคอมพิวเตอร์', 'BOTH'],
  ['CONS', 'ช่างก่อสร้าง', 'BOTH'],
  ['ARCH', 'ช่างเทคนิคสถาปัตยกรรม', 'BOTH'],
  ['IT', 'ช่างเทคโนโลยีสารสนเทศ', 'BOTH'],
  ['RAIL', 'ช่างเทคนิคควบคุม และซ่อมบำรุงระบบขนส่งทางราง', 'BOTH'],
  ['MECH', 'ช่างเมคคาทรอนิกส์ และหุ่นยนต์', 'BOTH'],
  ['LOGI', 'การจัดการโลจิสติกส์', 'BOTH'],
  ['BTEC', 'เทคนิคพื้นฐาน', 'BOTH'],
  ['BTECH', 'เทคโนโลยีพื้นฐาน', 'BOTH'],
];

const COMPANIES = [
  {
    loginId: 'hr@chonburitech.co.th',
    ownerName: 'ฝ่ายบุคคล บจก. ชลบุรีเทค',
    companyName: 'บริษัท ชลบุรีเทค จำกัด',
    taxId: '0205560001234',
    businessType: 'พัฒนาซอฟต์แวร์และไอที',
    address: 'นิคมอุตสาหกรรมอมตะซิตี้ ต.ดอนหัวฬ่อ อ.เมือง',
    province: 'ชลบุรี',
    contactPerson: 'คุณสุชาติ HR',
    contactPhone: '038123456',
    verified: 1,
  },
  {
    loginId: 'hr@amatamotors.co.th',
    ownerName: 'ฝ่ายบุคคล บจก. อมตะ ออโต้ พาร์ท',
    companyName: 'บริษัท อมตะ ออโต้ พาร์ท จำกัด (มหาชน)',
    taxId: '0205561002211',
    businessType: 'ผลิตชิ้นส่วนยานยนต์',
    address: '700/182 นิคมอมตะซิตี้ ชลบุรี อ.เมือง',
    province: 'ชลบุรี',
    contactPerson: 'คุณวิภาวรรณ',
    contactPhone: '038214101',
    verified: 1,
  },
  {
    loginId: 'hr@laemchabangport.co.th',
    ownerName: 'ฝ่ายบุคคล ท่าเรือแหลมฉบัง โลจิสติกส์',
    companyName: 'บริษัท แหลมฉบัง โลจิสติกส์ เทอร์มินอล จำกัด',
    taxId: '0205561003322',
    businessType: 'คลังสินค้าและโลจิสติกส์',
    address: '88/9 ต.ทุ่งสุขลา อ.ศรีราชา',
    province: 'ชลบุรี',
    contactPerson: 'คุณกิตติพงษ์',
    contactPhone: '038491202',
    verified: 1,
  },
  {
    loginId: 'hr@easternrobotics.co.th',
    ownerName: 'ฝ่ายบุคคล อีสเทิร์น โรโบติกส์',
    companyName: 'บริษัท อีสเทิร์น โรโบติกส์ แอนด์ ออโตเมชั่น จำกัด',
    taxId: '0205562004433',
    businessType: 'ระบบอัตโนมัติและหุ่นยนต์อุตสาหกรรม',
    address: '112 ม.4 ต.พานทอง อ.พานทอง',
    province: 'ชลบุรี',
    contactPerson: 'คุณณัฐพล',
    contactPhone: '038451303',
    verified: 1,
  },
  {
    loginId: 'hr@srirachaweld.co.th',
    ownerName: 'ฝ่ายบุคคล ศรีราชา สตีล เวิร์คส์',
    companyName: 'บริษัท ศรีราชา สตีล เวิร์คส์ จำกัด',
    taxId: '0205562005544',
    businessType: 'วิศวกรรมโครงสร้างเหล็กและงานเชื่อม',
    address: '205/12 ต.บ่อวิน อ.ศรีราชา',
    province: 'ชลบุรี',
    contactPerson: 'คุณสมศักดิ์',
    contactPhone: '038345404',
    verified: 1,
  },
  {
    loginId: 'hr@pattayapower.co.th',
    ownerName: 'ฝ่ายบุคคล พัทยา อิเล็กทริคอล',
    companyName: 'บริษัท พัทยา อิเล็กทริคอล เอ็นจิเนียริ่ง จำกัด',
    taxId: '0205562006655',
    businessType: 'ติดตั้งระบบไฟฟ้ากำลังและโซลาร์เซลล์',
    address: '45/8 ถ.สุขุมวิท ต.นาเกลือ อ.บางละมุง',
    province: 'ชลบุรี',
    contactPerson: 'คุณชลิตา',
    contactPhone: '038421505',
    verified: 1,
  },
  {
    loginId: 'hr@phantongmach.co.th',
    ownerName: 'ฝ่ายบุคคล พานทอง พรีซิชั่น',
    companyName: 'บริษัท พานทอง พรีซิชั่น แมชชีนนิ่ง จำกัด',
    taxId: '0205563007766',
    businessType: 'กลึง CNC และแม่พิมพ์โลหะ',
    address: '309/5 ต.มาบโป่ง อ.พานทอง',
    province: 'ชลบุรี',
    contactPerson: 'คุณธนากร',
    contactPhone: '038452606',
    verified: 1,
  },
  {
    loginId: 'hr@maptaphutpetro.co.th',
    ownerName: 'ฝ่ายบุคคล มาบตาพุด อินสทรูเมนท์',
    companyName: 'บริษัท มาบตาพุด อินสทรูเมนท์ แอนด์ คอนโทรล จำกัด',
    taxId: '0215560008877',
    businessType: 'ซ่อมบำรุงโรงงานปิโตรเคมีและอิเล็กทรอนิกส์',
    address: '99 ถ.ไอ-หนึ่ง นิคมมาบตาพุด อ.เมือง',
    province: 'ระยอง',
    contactPerson: 'คุณอรอุมา',
    contactPhone: '038683707',
    verified: 1,
  },
  {
    loginId: 'hr@rayongrail.co.th',
    ownerName: 'ฝ่ายบุคคล อีอีซี เรล ซิสเต็มส์',
    companyName: 'บริษัท อีอีซี เรล ซิสเต็มส์ เซอร์วิส จำกัด',
    taxId: '0215561009988',
    businessType: 'ซ่อมบำรุงระบบขนส่งทางรางและอาณัติสัญญาณ',
    address: '188 นิคมอีสเทิร์นซีบอร์ด ต.ปลวกแดง',
    province: 'ระยอง',
    contactPerson: 'คุณปรเมศวร์',
    contactPhone: '038954808',
    verified: 1,
  },
  {
    loginId: 'hr@wellgrowtech.co.th',
    ownerName: 'ฝ่ายบุคคล เวลโกรว์ เมทัล',
    companyName: 'บริษัท เวลโกรว์ อินดัสเทรียล เทค จำกัด',
    taxId: '0245560001122',
    businessType: 'ขึ้นรูปโลหะและระบบอัตโนมัติ',
    address: '68 หมู่ 5 นิคมเวลโกรว์ อ.บางปะกง',
    province: 'ฉะเชิงเทรา',
    contactPerson: 'คุณจิราภรณ์',
    contactPhone: '038570909',
    verified: 1,
  },
  {
    loginId: 'hr@gatewaybuild.co.th',
    ownerName: 'ฝ่ายบุคคล เกตเวย์ คอนสตรัคชั่น',
    companyName: 'บริษัท เกตเวย์ ซีวิล แอนด์ อาร์ค จำกัด',
    taxId: '0245561002233',
    businessType: 'รับเหมาก่อสร้างและออกแบบสถาปัตย์',
    address: '140 นิคมเกตเวย์ซิตี้ อ.แปลงยาว',
    province: 'ฉะเชิงเทรา',
    contactPerson: 'คุณสุรชัย',
    contactPhone: '038575110',
    verified: 1,
  },
  {
    loginId: 'hr@bkkmetro.co.th',
    ownerName: 'ฝ่ายบุคคล เมโทร เรล อินโนเวชั่น',
    companyName: 'บริษัท เมโทร เรล อินโนเวชั่น จำกัด',
    taxId: '0105560003344',
    businessType: 'ระบบรางและรถไฟฟ้า',
    address: '250 ถ.พระราม 9 เขตห้วยขวาง',
    province: 'กรุงเทพมหานคร',
    contactPerson: 'คุณวรัญญา',
    contactPhone: '026411211',
    verified: 1,
  },
  {
    loginId: 'hr@bangpootech.co.th',
    ownerName: 'ฝ่ายบุคคล บางปู อิเล็กทรอนิกส์',
    companyName: 'บริษัท บางปู ไมโครอิเล็กทรอนิกส์ จำกัด',
    taxId: '0115560004455',
    businessType: 'ผลิตแผงวงจรและอุปกรณ์อิเล็กทรอนิกส์',
    address: '512 นิคมบางปู อ.เมือง',
    province: 'สมุทรปราการ',
    contactPerson: 'คุณพิชัย',
    contactPhone: '027091312',
    verified: 1,
  },
  {
    loginId: 'hr@navanakorncloud.co.th',
    ownerName: 'ฝ่ายบุคคล นวนคร คลาวด์ แอนด์ ไอที',
    companyName: 'บริษัท นวนคร คลาวด์ เซอร์วิส จำกัด',
    taxId: '0135560005566',
    businessType: 'โครงสร้างพื้นฐานไอทีและเครือข่าย',
    address: '101/40 นิคมนวนคร อ.คลองหลวง',
    province: 'ปทุมธานี',
    contactPerson: 'คุณภัทรพล',
    contactPhone: '025291413',
    verified: 1,
  },
  {
    loginId: 'hr@rojanaauto.co.th',
    ownerName: 'ฝ่ายบุคคล โรจนะ พาวเวอร์เทรน',
    companyName: 'บริษัท โรจนะ พาวเวอร์เทรน จำกัด',
    taxId: '0145560006677',
    businessType: 'ประกอบเครื่องยนต์และเกียร์รถยนต์',
    address: '77 สวนอุตสาหกรรมโรจนะ อ.อุทัย',
    province: 'พระนครศรีอยุธยา',
    contactPerson: 'คุณอำนาจ',
    contactPhone: '035330514',
    verified: 1,
  },
  {
    loginId: 'hr@lannadesign.co.th',
    ownerName: 'ฝ่ายบุคคล ล้านนา อาร์คิเทคเจอร์',
    companyName: 'บริษัท ล้านนา สตูดิโอ แอนด์ บิลด์ จำกัด',
    taxId: '0505560007788',
    businessType: 'สถาปัตยกรรมและก่อสร้าง',
    address: '89 ถ.นิมมานเหมินท์ อ.เมือง',
    province: 'เชียงใหม่',
    contactPerson: 'คุณมนัสนันท์',
    contactPhone: '053211615',
    verified: 1,
  },
  {
    loginId: 'hr@lamphunelec.co.th',
    ownerName: 'ฝ่ายบุคคล ลำพูน เซมิคอนดักเตอร์',
    companyName: 'บริษัท นอร์ทเทิร์น อิเล็กทริค แอลพีเอ็น จำกัด',
    taxId: '0515560008899',
    businessType: 'อุปกรณ์ไฟฟ้าและอิเล็กทรอนิกส์',
    address: '62 นิคมภาคเหนือ อ.เมือง',
    province: 'ลำพูน',
    contactPerson: 'คุณศิริพร',
    contactPhone: '053581716',
    verified: 1,
  },
  {
    loginId: 'hr@koratmech.co.th',
    ownerName: 'ฝ่ายบุคคล โคราช เมคคาทรอนิกส์',
    companyName: 'บริษัท อีสาน เมคคาทรอนิกส์ จำกัด',
    taxId: '0305560009900',
    businessType: 'เครื่องจักรกลการเกษตรและหุ่นยนต์',
    address: '333 เขตอุตสาหกรรมสุรนารี อ.เมือง',
    province: 'นครราชสีมา',
    contactPerson: 'คุณเกรียงไกร',
    contactPhone: '044212817',
    verified: 1,
  },
  {
    loginId: 'hr@khonkaendata.co.th',
    ownerName: 'ฝ่ายบุคคล ขอนแก่น ดิจิทัล ฮับ',
    companyName: 'บริษัท ขอนแก่น ดิจิทัล โซลูชัน จำกัด',
    taxId: '0405560001011',
    businessType: 'พัฒนาซอฟต์แวร์และซัพพอร์ตไอที',
    address: '150 ถ.มิตรภาพ อ.เมือง',
    province: 'ขอนแก่น',
    contactPerson: 'คุณนฤมล',
    contactPhone: '043222918',
    verified: 1,
  },
  {
    loginId: 'hr@hatyailogi.co.th',
    ownerName: 'ฝ่ายบุคคล หาดใหญ่ เซาท์เทิร์น โลจิสติกส์',
    companyName: 'บริษัท เซาท์เทิร์น ซัพพลายเชน จำกัด',
    taxId: '0905560002022',
    businessType: 'ขนส่งและกระจายสินค้าภาคใต้',
    address: '44 ถ.กาญจนวณิชย์ อ.หาดใหญ่',
    province: 'สงขลา',
    contactPerson: 'คุณอภิสิทธิ์',
    contactPhone: '074233019',
    verified: 1,
  },
  {
    loginId: 'hr@ratchaburipower.co.th',
    ownerName: 'ฝ่ายบุคคล ราชบุรี เอ็นเนอร์ยี',
    companyName: 'บริษัท เวสเทิร์น พาวเวอร์ กริด จำกัด',
    taxId: '0705560003033',
    businessType: 'สถานีไฟฟ้าแรงสูงและระบบควบคุม',
    address: '19 ต.เจดีย์หัก อ.เมือง',
    province: 'ราชบุรี',
    contactPerson: 'คุณยุทธนา',
    contactPhone: '032311120',
    verified: 0,
  },
  {
    loginId: 'hr@kanchanacivil.co.th',
    ownerName: 'ฝ่ายบุคคล กาญจนบุรี โยธา',
    companyName: 'บริษัท เวสต์ คอนสตรัคชั่น กรุ๊ป จำกัด',
    taxId: '0715560004044',
    businessType: 'ก่อสร้างโครงสร้างพื้นฐาน',
    address: '55 ถ.แสงชูโต อ.เมือง',
    province: 'กาญจนบุรี',
    contactPerson: 'คุณสุธีร์',
    contactPhone: '034511221',
    verified: 0,
  },
  {
    loginId: 'hr@suratmarine.co.th',
    ownerName: 'ฝ่ายบุคคล สุราษฎร์ มารีน เวลด์',
    companyName: 'บริษัท สุราษฎร์ มารีน เอ็นจิเนียริ่ง จำกัด',
    taxId: '0845560005055',
    businessType: 'ต่อเรือและงานเชื่อมโครงสร้าง',
    address: '72 ต.ปากน้ำ อ.เมือง',
    province: 'สุราษฎร์ธานี',
    contactPerson: 'คุณชัชวาล',
    contactPhone: '077271322',
    verified: 0,
  },
];

const POSTING_SEEDS = [
  { companyLogin: 'hr@chonburitech.co.th', dept: 'IT', title: 'ช่างเทคนิคฝึกหัด (IT Support & Network)', desc: 'ดูแลระบบเครือข่ายภายในองค์กร แก้ไขปัญหาฮาร์ดแวร์และซอฟต์แวร์เบื้องต้น และสนับสนุนผู้ใช้งาน', req: 'กำลังศึกษา ปวช.3 หรือ ปวส.2 สาขาเทคโนโลยีสารสนเทศ', loc: 'นิคมอมตะซิตี้ อ.เมือง ชลบุรี', allow: 'เบี้ยเลี้ยง 400 บ./วัน + อาหารกลางวัน', slots: 6 },
  { companyLogin: 'hr@chonburitech.co.th', dept: 'COMP', title: 'นักศึกษาฝึกงานซ่อมบำรุงคอมพิวเตอร์และเซิร์ฟเวอร์', desc: 'ประกอบ ตรวจซ่อม PC/Server และติดตั้งระบบปฏิบัติการในห้องแล็บ', req: 'มีความรู้พื้นฐานเครือข่ายและฮาร์ดแวร์คอมพิวเตอร์', loc: 'นิคมอมตะซิตี้ อ.เมือง ชลบุรี', allow: 'เบี้ยเลี้ยง 380 บ./วัน + รถรับส่ง', slots: 4 },
  { companyLogin: 'hr@navanakorncloud.co.th', dept: 'IT', title: 'ผู้ช่วยดูแลระบบคลาวด์และศูนย์ข้อมูล (Data Center)', desc: 'ตรวจสอบสถานะเซิร์ฟเวอร์ เดินสายแลนไฟเบอร์ และทำรายงานประจำวัน', req: 'สนใจระบบ Linux และ Network พื้นฐาน', loc: 'นิคมนวนคร อ.คลองหลวง ปทุมธานี', allow: 'เบี้ยเลี้ยง 420 บ./วัน + มีที่พัก', slots: 4 },
  { companyLogin: 'hr@khonkaendata.co.th', dept: 'IT', title: 'นักศึกษาฝึกงานพัฒนาเว็บและฐานข้อมูล MySQL', desc: 'ร่วมพัฒนาเว็บแอปพลิเคชันด้วย JavaScript และทดสอบระบบฐานข้อมูล', req: 'มีพื้นฐาน HTML/CSS/JavaScript', loc: 'ถ.มิตรภาพ อ.เมือง ขอนแก่น', allow: 'เบี้ยเลี้ยง 350 บ./วัน', slots: 3 },
  { companyLogin: 'hr@navanakorncloud.co.th', dept: 'COMP', title: 'ช่างเทคนิคติดตั้งอุปกรณ์ IoT และ CCTV', desc: 'ติดตั้งและตั้งค่าระบบกล้องวงจรปิด IP Camera และเซนเซอร์อัจฉริยะ', req: 'ขยัน เรียนรู้ไว ทำงานเป็นทีมได้', loc: 'นิคมนวนคร อ.คลองหลวง ปทุมธานี', allow: 'เบี้ยเลี้ยง 380 บ./วัน + มีที่พัก', slots: 4 },
  { companyLogin: 'hr@amatamotors.co.th', dept: 'AUTO', title: 'ช่างเทคนิคซ่อมบำรุงรถยนต์และระบบ EV เบื้องต้น', desc: 'ตรวจเช็คระยะ ซ่อมช่วงล่าง และเรียนรู้ระบบวิเคราะห์ปัญหารถยนต์สมัยใหม่', req: 'นักศึกษา ปวช.3 / ปวส.2 สาขาช่างยนต์', loc: 'นิคมอมตะซิตี้ อ.เมือง ชลบุรี', allow: 'เบี้ยเลี้ยง 400 บ./วัน + ชุดฟอร์ม + รถรับส่ง', slots: 8 },
  { companyLogin: 'hr@rojanaauto.co.th', dept: 'AUTO', title: 'นักศึกษาฝึกงานสายประกอบและทดสอบเครื่องยนต์', desc: 'ปฏิบัติงานในสายการประกอบเครื่องยนต์และตรวจเช็คคุณภาพมาตรฐานโรงงาน', req: 'ตรงต่อเวลา รักษาความปลอดภัยในการทำงาน', loc: 'สวนอุตสาหกรรมโรจนะ พระนครศรีอยุธยา', allow: 'เบี้ยเลี้ยง 420 บ./วัน + มีที่พัก + อาหารฟรี', slots: 6 },
  { companyLogin: 'hr@phantongmach.co.th', dept: 'MACH', title: 'ช่างกลึง CNC และกัดขึ้นรูปโลหะความละเอียดสูง', desc: 'ควบคุมเครื่อง CNC กลึง-กัดชิ้นส่วนยานยนต์ และวัดขนาดด้วยไมโครมิเตอร์', req: 'อ่านแบบเครื่องกลเบื้องต้นได้', loc: 'ต.มาบโป่ง อ.พานทอง ชลบุรี', allow: 'เบี้ยเลี้ยง 390 บ./วัน + เบี้ยขยัน', slots: 6 },
  { companyLogin: 'hr@wellgrowtech.co.th', dept: 'MACH', title: 'ช่างเทคนิคแม่พิมพ์โลหะและซ่อมบำรุงเครื่องจักร', desc: 'ถอดประกอบ ตรวจเช็ค และบำรุงรักษาแม่พิมพ์ปั๊มโลหะ', req: 'กำลังศึกษาสาขาช่างกลโรงงาน หรือเทคนิคการผลิต', loc: 'นิคมเวลโกรว์ อ.บางปะกง ฉะเชิงเทรา', allow: 'เบี้ยเลี้ยง 400 บ./วัน + รถรับส่ง', slots: 5 },
  { companyLogin: 'hr@srirachaweld.co.th', dept: 'WELD', title: 'ช่างเชื่อมประกอบโครงสร้างเหล็ก (MIG/TIG/SMAW)', desc: 'ปฏิบัติงานเชื่อมประกอบชิ้นส่วนโครงสร้างเหล็กอุตสาหกรรมและงานตรวจสอบแนวเชื่อม', req: 'ผ่านการฝึกเชื่อมเบื้องต้นและใส่ใจความปลอดภัย', loc: 'ต.บ่อวิน อ.ศรีราชา ชลบุรี', allow: 'เบี้ยเลี้ยง 450 บ./วัน + มีที่พัก', slots: 6 },
  { companyLogin: 'hr@wellgrowtech.co.th', dept: 'WELD', title: 'ผู้ช่วยตรวจสอบคุณภาพงานเชื่อม (NDT Helper)', desc: 'ตรวจสอบรอยเชื่อมด้วยสายตาและเครื่องมือทดสอบเบื้องต้น', req: 'สาขาช่างเชื่อมโลหะ ปวช./ปวส.', loc: 'นิคมเวลโกรว์ อ.บางปะกง ฉะเชิงเทรา', allow: 'เบี้ยเลี้ยง 400 บ./วัน + อาหารกลางวัน', slots: 4 },
  { companyLogin: 'hr@pattayapower.co.th', dept: 'ELEC', title: 'ช่างไฟฟ้ากำลังติดตั้งตู้คอนโทรลและระบบโซลาร์', desc: 'เดินสายไฟอาคารโรงงาน ประกอบตู้ MDB และตรวจวัดค่าทางไฟฟ้า', req: 'สามารถใช้มัลติมิเตอร์และอ่านวงจรไฟฟ้ากำลังได้', loc: 'ถ.สุขุมวิท อ.บางละมุง ชลบุรี', allow: 'เบี้ยเลี้ยง 400 บ./วัน + มีที่พัก', slots: 6 },
  { companyLogin: 'hr@lamphunelec.co.th', dept: 'ELEC', title: 'ช่างซ่อมบำรุงระบบไฟฟ้าโรงงานอุตสาหกรรม', desc: 'ตรวจเช็คหม้อแปลง มอเตอร์ไฟฟ้า 3 เฟส และระบบส่องสว่างในโรงงาน', req: 'สาขาช่างไฟฟ้ากำลัง มีความรับผิดชอบสูง', loc: 'นิคมภาคเหนือ อ.เมือง ลำพูน', allow: 'เบี้ยเลี้ยง 380 บ./วัน + มีที่พัก', slots: 4 },
  { companyLogin: 'hr@maptaphutpetro.co.th', dept: 'ELTR', title: 'ช่างเทคนิคเครื่องมือวัดและอิเล็กทรอนิกส์อุตสาหกรรม', desc: 'สอบเทียบเซนเซอร์วัดความดัน/อุณหภูมิ และซ่อมแผงวงจรควบคุม', req: 'สาขาช่างอิเล็กทรอนิกส์ อ่านวงจรเบื้องต้นได้', loc: 'นิคมมาบตาพุด อ.เมือง ระยอง', allow: 'เบี้ยเลี้ยง 430 บ./วัน + รถรับส่ง + ชุดPPE', slots: 5 },
  { companyLogin: 'hr@bangpootech.co.th', dept: 'ELTR', title: 'นักศึกษาฝึกงานตรวจสอบคุณภาพแผงวงจร PCB', desc: 'ทดสอบการทำงานบอร์ดอิเล็กทรอนิกส์ด้วย Oscilloscope และงานบัดกรี SMD', req: 'ละเอียดรอบคอบ สายตาดี', loc: 'นิคมบางปู อ.เมือง สมุทรปราการ', allow: 'เบี้ยเลี้ยง 390 บ./วัน + อาหารกลางวัน', slots: 5 },
  { companyLogin: 'hr@gatewaybuild.co.th', dept: 'CONS', title: 'ผู้ช่วยโฟร์แมนควบคุมงานก่อสร้างอาคารโรงงาน', desc: 'ตรวจสอบแบบก่อสร้าง ตรวจวัดระดับงานโครงสร้างคอนกรีต และทำรายงานหน้างาน', req: 'สาขาช่างก่อสร้าง ปวช.3 / ปวส.2', loc: 'นิคมเกตเวย์ซิตี้ อ.แปลงยาว ฉะเชิงเทรา', allow: 'เบี้ยเลี้ยง 400 บ./วัน + มีที่พัก', slots: 5 },
  { companyLogin: 'hr@lannadesign.co.th', dept: 'CONS', title: 'ช่างเทคนิคสำรวจและประมาณราคาก่อสร้าง', desc: 'ใช้กล้องระดับ/กล้อง Total Station และถอดปริมาณวัสดุ BOQ', req: 'ขยัน อดทน ทำงานภาคสนามได้', loc: 'ถ.นิมมานเหมินท์ อ.เมือง เชียงใหม่', allow: 'เบี้ยเลี้ยง 370 บ./วัน + มีที่พัก', slots: 3 },
  { companyLogin: 'hr@lannadesign.co.th', dept: 'ARCH', title: 'นักศึกษาฝึกงานเขียนแบบสถาปัตยกรรม (AutoCAD/Revit)', desc: 'จัดทำแบบก่อสร้าง 2D/3D และโมเดลนำเสนอโครงการ', req: 'ใช้โปรแกรม AutoCAD หรือ SketchUp เบื้องต้นได้', loc: 'ถ.นิมมานเหมินท์ อ.เมือง เชียงใหม่', allow: 'เบี้ยเลี้ยง 380 บ./วัน', slots: 4 },
  { companyLogin: 'hr@gatewaybuild.co.th', dept: 'ARCH', title: 'ผู้ช่วยสถาปนิกจัดทำแบบขออนุญาตก่อสร้าง', desc: 'เขียนแบบขยายรายละเอียดสถาปัตย์และประสานงานวิศวกร', req: 'สาขาช่างเทคนิคสถาปัตยกรรม', loc: 'นิคมเกตเวย์ซิตี้ อ.แปลงยาว ฉะเชิงเทรา', allow: 'เบี้ยเลี้ยง 380 บ./วัน + รถรับส่ง', slots: 3 },
  { companyLogin: 'hr@rayongrail.co.th', dept: 'RAIL', title: 'ช่างเทคนิคซ่อมบำรุงระบบขนส่งทางรางและรางประแจ', desc: 'ตรวจสอบสภาพราง ระบบจ่ายไฟ และอุปกรณ์อาณัติสัญญาณในศูนย์ซ่อมบำรุง', req: 'สาขาช่างเทคนิคควบคุมและซ่อมบำรุงระบบขนส่งทางราง', loc: 'นิคมอีสเทิร์นซีบอร์ด อ.ปลวกแดง ระยอง', allow: 'เบี้ยเลี้ยง 450 บ./วัน + มีที่พัก + รถรับส่ง', slots: 6 },
  { companyLogin: 'hr@bkkmetro.co.th', dept: 'RAIL', title: 'นักศึกษาฝึกงานซ่อมบำรุงขบวนรถไฟฟ้าและระบบเบรก', desc: 'เรียนรู้การตรวจเช็คระบบขับเคลื่อนและประตูอัตโนมัติรถไฟฟ้า', req: 'มีความตั้งใจเรียนรู้มาตรฐานความปลอดภัยระบบราง', loc: 'ถ.พระราม 9 เขตห้วยขวาง กรุงเทพมหานคร', allow: 'เบี้ยเลี้ยง 450 บ./วัน + ค่าเดินทาง', slots: 5 },
  { companyLogin: 'hr@easternrobotics.co.th', dept: 'MECH', title: 'ช่างเทคนิคเมคคาทรอนิกส์และเขียนโปรแกรม PLC', desc: 'ประกอบตู้ควบคุม PLC, เซนเซอร์นิวเมติกส์ และทดสอบแขนกลอุตสาหกรรม', req: 'มีพื้นฐาน PLC หรือวงจรควบคุมอัตโนมัติ', loc: 'ต.พานทอง อ.พานทอง ชลบุรี', allow: 'เบี้ยเลี้ยง 430 บ./วัน + อาหารกลางวัน', slots: 6 },
  { companyLogin: 'hr@koratmech.co.th', dept: 'MECH', title: 'นักศึกษาฝึกงานระบบอัตโนมัติและแขนกลโรงงาน', desc: 'บำรุงรักษาระบบนิวเมติกส์ ไฮดรอลิกส์ และสายพานลำเลียงอัจฉริยะ', req: 'สาขาช่างเมคคาทรอนิกส์และหุ่นยนต์', loc: 'เขตอุตสาหกรรมสุรนารี อ.เมือง นครราชสีมา', allow: 'เบี้ยเลี้ยง 380 บ./วัน + มีที่พัก', slots: 4 },
  { companyLogin: 'hr@laemchabangport.co.th', dept: 'LOGI', title: 'เจ้าหน้าที่ฝึกหัดบริหารคลังสินค้าและตู้คอนเทนเนอร์', desc: 'บันทึกข้อมูล WMS ตรวจนับสต็อก และประสานงานรถขนส่งท่าเรือแหลมฉบัง', req: 'สาขาการจัดการโลจิสติกส์ ใช้ Excel เบื้องต้นได้', loc: 'ต.ทุ่งสุขลา อ.ศรีราชา ชลบุรี', allow: 'เบี้ยเลี้ยง 400 บ./วัน + รถรับส่ง + อาหารกลางวัน', slots: 8 },
  { companyLogin: 'hr@hatyailogi.co.th', dept: 'LOGI', title: 'นักศึกษาฝึกงานวางแผนเส้นทางขนส่งและกระจายสินค้า', desc: 'จัดตารางปล่อยรถ ติดตามสถานะพัสดุ และจัดทำเอกสารส่งออก', req: 'สื่อสารดี รอบคอบ ทำงานเป็นระบบ', loc: 'ถ.กาญจนวณิชย์ อ.หาดใหญ่ สงขลา', allow: 'เบี้ยเลี้ยง 360 บ./วัน + มีที่พัก', slots: 4 },
  { companyLogin: 'hr@amatamotors.co.th', dept: 'BTEC', title: 'ช่างฝึกหัดงานพื้นฐานโรงงานและตรวจวัดชิ้นงาน', desc: 'เรียนรู้การใช้เครื่องมือวัดพื้นฐาน งานตะไบ เจาะ และบำรุงรักษาเครื่องมือ', req: 'นักศึกษาสาขาเทคนิคพื้นฐาน มีวินัยและความปลอดภัย', loc: 'นิคมอมตะซิตี้ อ.เมือง ชลบุรี', allow: 'เบี้ยเลี้ยง 360 บ./วัน + รถรับส่ง', slots: 5 },
  { companyLogin: 'hr@easternrobotics.co.th', dept: 'BTEC', title: 'ผู้ช่วยช่างประกอบชุดควบคุมเครื่องจักรอุตสาหกรรม', desc: 'เตรียมสายไฟ ติดป้าย Tag และประกอบอุปกรณ์ตู้ไฟเบื้องต้น', req: 'สาขาเทคนิคพื้นฐาน ปวช.', loc: 'ต.พานทอง อ.พานทอง ชลบุรี', allow: 'เบี้ยเลี้ยง 360 บ./วัน + อาหารกลางวัน', slots: 4 },
  { companyLogin: 'hr@chonburitech.co.th', dept: 'BTECH', title: 'นักศึกษาฝึกงานเทคโนโลยีดิจิทัลและเอกสารสำนักงาน', desc: 'จัดทำฐานข้อมูลเอกสารฝึกงานดิจิทัลและสนับสนุนงานประสานงานโครงการ', req: 'สาขาเทคโนโลยีพื้นฐาน ใช้คอมพิวเตอร์สำนักงานคล่อง', loc: 'นิคมอมตะซิตี้ อ.เมือง ชลบุรี', allow: 'เบี้ยเลี้ยง 350 บ./วัน', slots: 4 },
  { companyLogin: 'hr@bangpootech.co.th', dept: 'BTECH', title: 'ผู้ช่วยบันทึกข้อมูลการผลิตและควบคุมคุณภาพ', desc: 'คีย์ข้อมูล QC ประจำสายการผลิตและจัดทำสรุปผลรายสัปดาห์', req: 'สาขาเทคโนโลยีพื้นฐาน', loc: 'นิคมบางปู อ.เมือง สมุทรปราการ', allow: 'เบี้ยเลี้ยง 360 บ./วัน + อาหารกลางวัน', slots: 4 },
  { companyLogin: 'hr@maptaphutpetro.co.th', dept: 'ELEC', title: 'ช่างไฟฟ้าควบคุมมอเตอร์และอินเวอร์เตอร์โรงงาน', desc: 'ตรวจสอบมอเตอร์ ตู้ MCC และระบบสายดินโรงงาน', req: 'สาขาช่างไฟฟ้ากำลัง ปวช.3/ปวส.2', loc: 'นิคมมาบตาพุด อ.เมือง ระยอง', allow: 'เบี้ยเลี้ยง 420 บ./วัน + รถรับส่ง', slots: 4 },
];

const EXTRA_STUDENTS = [
  { code: '67219010007', name: 'นางสาวพิมพ์ใจ รักเรียน', dept: 'IT', grade: 'ปวช.3', age: 18, gpa: 3.82, phone: '0810000007', sameRoom: true },
  { code: '67219010008', name: 'นายกิตติธัช พัฒนกิจ', dept: 'IT', grade: 'ปวช.3', age: 18, gpa: 3.45, phone: '0810000008', sameRoom: true },
  { code: '67219010009', name: 'นางสาวปวีณา ศรีสุข', dept: 'IT', grade: 'ปวช.3', age: 18, gpa: 3.91, phone: '0810000009', sameRoom: true },
  { code: '67219010010', name: 'นายธนวัฒน์ ชัยชนะ', dept: 'IT', grade: 'ปวช.3', age: 18, gpa: 3.28, phone: '0810000010', sameRoom: true },
  { code: '67219010011', name: 'นายภาคภูมิ อินทรี', dept: 'AUTO', grade: 'ปวส.2', age: 20, gpa: 3.55, phone: '0810000011', sameRoom: false },
  { code: '67219010012', name: 'นายสุรศักดิ์ วงษ์คำ', dept: 'AUTO', grade: 'ปวช.3', age: 18, gpa: 3.34, phone: '0810000012', sameRoom: false },
  { code: '67219010013', name: 'นายณัฐวุฒิ แสงทอง', dept: 'ELEC', grade: 'ปวส.2', age: 20, gpa: 3.68, phone: '0810000013', sameRoom: false },
  { code: '67219010014', name: 'นายเจษฎาภรณ์ มั่นคง', dept: 'MECH', grade: 'ปวส.2', age: 20, gpa: 3.74, phone: '0810000014', sameRoom: false },
  { code: '67219010015', name: 'นางสาวกัญญารัตน์ ทองแท้', dept: 'LOGI', grade: 'ปวส.2', age: 20, gpa: 3.88, phone: '0810000015', sameRoom: false },
  { code: '67219010016', name: 'นายวชิรวิทย์ แก้วใส', dept: 'COMP', grade: 'ปวช.3', age: 18, gpa: 3.51, phone: '0810000016', sameRoom: false },
  { code: '67219010017', name: 'นายธีรภัทร บุญมี', dept: 'WELD', grade: 'ปวช.3', age: 18, gpa: 3.40, phone: '0810000017', sameRoom: false },
  { code: '67219010018', name: 'นายอนุชา ใจกล้า', dept: 'RAIL', grade: 'ปวส.2', age: 20, gpa: 3.79, phone: '0810000018', sameRoom: false },
];

async function ensureUser(conn, { role, loginId, email, phone, secretPlain, fullName }) {
  const [existing] = await conn.query(`SELECT id FROM users WHERE login_id = ? LIMIT 1`, [loginId]);
  if (existing.length) {
    return Number(existing[0].id);
  }
  const passwordHash = await hashSecret(secretPlain);
  const [res] = await conn.query(
    `INSERT INTO users (role, login_id, email, phone, password_hash, full_name, is_active, must_change_password)
     VALUES (?, ?, ?, ?, ?, ?, 1, 0)`,
    [role, loginId, email || null, phone || null, passwordHash, fullName]
  );
  return Number(res.insertId);
}

async function main() {
  const result = await withTransaction(async (conn) => {
    for (const [code, nameTh, levelType] of REAL_DEPARTMENTS) {
      await conn.query(
        `INSERT INTO departments (code, name_th, level_type, is_active)
         VALUES (?, ?, ?, 1)
         ON DUPLICATE KEY UPDATE name_th = VALUES(name_th), level_type = VALUES(level_type), is_active = 1`,
        [code, nameTh, levelType]
      );
    }

    await conn.query(
      `INSERT IGNORE INTO academic_terms (academic_year, semester, start_date, end_date, is_current)
       VALUES (2569, 2, '2026-10-15', '2027-02-28', 1)`
    );

    const [deptRows] = await conn.query(`SELECT id, code FROM departments`);
    const deptByCode = new Map(deptRows.map((d) => [d.code, Number(d.id)]));

    const [termRows] = await conn.query(
      `SELECT id FROM academic_terms WHERE academic_year = 2569 AND semester = 2 LIMIT 1`
    );
    const termId = Number(termRows[0].id);

    const adminId = await ensureUser(conn, {
      role: 'admin',
      loginId: 'admin',
      email: 'admin@ctc.ac.th',
      phone: '038277001',
      secretPlain: 'Admin@1234',
      fullName: 'ผู้ดูแลระบบ วิทยาลัยเทคนิคชลบุรี',
    });

    const dveId = await ensureUser(conn, {
      role: 'dve_staff',
      loginId: 'dve@ctc.ac.th',
      email: 'dve@ctc.ac.th',
      phone: '038277002',
      secretPlain: 'DveStaff@1234',
      fullName: 'เจ้าหน้าที่งานทวิภาคี',
    });

    const advisorItId = await ensureUser(conn, {
      role: 'advisor',
      loginId: 'advisor.it@ctc.ac.th',
      email: 'advisor.it@ctc.ac.th',
      phone: '0891112233',
      secretPlain: 'Advisor@1234',
      fullName: 'อ.วิชัย ใจดี (ครูที่ปรึกษา IT)',
    });

    await conn.query(
      `INSERT IGNORE INTO advisor_profiles (user_id, department_id, employee_code, position_title)
       VALUES (?, ?, 'ADV-IT-01', 'ครูที่ปรึกษาแผนกเทคโนโลยีสารสนเทศ')`,
      [advisorItId, deptByCode.get('IT')]
    );

    const [itClassRows] = await conn.query(
      `SELECT id FROM classrooms
       WHERE department_id = ? AND academic_term_id = ? AND grade_level = 'ปวช.3' AND room_name = 'ห้อง 1'
       LIMIT 1`,
      [deptByCode.get('IT'), termId]
    );
    let itClassroomId;
    if (itClassRows.length) {
      itClassroomId = Number(itClassRows[0].id);
    } else {
      const [cRes] = await conn.query(
        `INSERT INTO classrooms (department_id, academic_term_id, grade_level, room_name, advisor_user_id)
         VALUES (?, ?, 'ปวช.3', 'ห้อง 1', ?)`,
        [deptByCode.get('IT'), termId, advisorItId]
      );
      itClassroomId = Number(cRes.insertId);
    }

    const demoNationalId = '1200100123456';
    const demoStudentId = await ensureUser(conn, {
      role: 'student',
      loginId: '67219010006',
      email: '67219010006@student.ctc.ac.th',
      phone: '0810000006',
      secretPlain: demoNationalId,
      fullName: 'นายสมชาย ใจดี',
    });

    await conn.query(
      `INSERT IGNORE INTO student_profiles (
         user_id, student_code, department_id, classroom_id, age, grade_level, gpa,
         address, emergency_contact_name, emergency_contact_phone, resume_url, resume_filename, national_id_encrypted
       ) VALUES (?, '67219010006', ?, ?, 18, 'ปวช.3', 3.65, 'ต.บ้านสวน อ.เมือง จ.ชลบุรี', 'นางสมหญิง ใจดี', '0812345678',
                 'http://localhost:4000/uploads/resumes/9f284547-ac69-4ce1-a63d-f3caa2dec33e.pdf', 'Resume_Somchai.pdf', ?)`,
      [demoStudentId, deptByCode.get('IT'), itClassroomId, encryptNationalId(demoNationalId)]
    );

    const parentId = await ensureUser(conn, {
      role: 'parent',
      loginId: '0812345678',
      email: 'parent.demo@example.com',
      phone: '0812345678',
      secretPlain: 'Parent@1234',
      fullName: 'นางสมหญิง ใจดี',
    });

    await conn.query(
      `INSERT IGNORE INTO student_parents (
         student_user_id, parent_user_id, relationship_type,
         verification_status, verified_by_user_id, verified_at
       ) VALUES (?, ?, 'มารดา', 'VERIFIED', ?, NOW())`,
      [demoStudentId, parentId, advisorItId]
    );

    // Ensure extra classrooms for other departments
    const classroomByDept = new Map([['IT', itClassroomId]]);
    for (const deptCode of ['AUTO', 'ELEC', 'MECH', 'LOGI', 'COMP', 'WELD', 'RAIL']) {
      const deptId = deptByCode.get(deptCode);
      if (!deptId) continue;
      const grade = ['ELEC', 'MECH', 'LOGI', 'RAIL'].includes(deptCode) ? 'ปวส.2' : 'ปวช.3';
      const [rows] = await conn.query(
        `SELECT id FROM classrooms WHERE department_id = ? AND academic_term_id = ? AND grade_level = ? AND room_name = 'ห้อง 1' LIMIT 1`,
        [deptId, termId, grade]
      );
      if (rows.length) {
        classroomByDept.set(deptCode, Number(rows[0].id));
      } else {
        const [ins] = await conn.query(
          `INSERT INTO classrooms (department_id, academic_term_id, grade_level, room_name, advisor_user_id)
           VALUES (?, ?, ?, 'ห้อง 1', NULL)`,
          [deptId, termId, grade]
        );
        classroomByDept.set(deptCode, Number(ins.insertId));
      }
    }

    // Seed extra students
    const studentIdByCode = new Map([['67219010006', demoStudentId]]);
    for (const s of EXTRA_STUDENTS) {
      const uid = await ensureUser(conn, {
        role: 'student',
        loginId: s.code,
        email: `${s.code}@student.ctc.ac.th`,
        phone: s.phone,
        secretPlain: demoNationalId,
        fullName: s.name,
      });
      studentIdByCode.set(s.code, uid);
      const deptId = deptByCode.get(s.dept);
      const classId = s.sameRoom ? itClassroomId : classroomByDept.get(s.dept) || itClassroomId;
      await conn.query(
        `INSERT IGNORE INTO student_profiles (
           user_id, student_code, department_id, classroom_id, age, grade_level, gpa,
           address, emergency_contact_name, emergency_contact_phone, resume_url, resume_filename, national_id_encrypted
         ) VALUES (?, ?, ?, ?, ?, ?, ?, 'อ.เมือง จ.ชลบุรี', 'ผู้ปกครองนักเรียน', ?,
                   'http://localhost:4000/uploads/resumes/9f284547-ac69-4ce1-a63d-f3caa2dec33e.pdf', ?, ?)`,
        [uid, s.code, deptId, classId, s.age, s.grade, s.gpa, s.phone, `Resume_${s.code}.pdf`, encryptNationalId(demoNationalId)]
      );
    }

    // Seed companies across 6 regions
    const companyIdByLogin = new Map();
    for (const c of COMPANIES) {
      const ownerId = await ensureUser(conn, {
        role: 'company',
        loginId: c.loginId,
        email: c.loginId,
        phone: c.contactPhone,
        secretPlain: 'Company@1234',
        fullName: c.ownerName,
      });

      const [compRows] = await conn.query(`SELECT id FROM companies WHERE owner_user_id = ? LIMIT 1`, [ownerId]);
      let compId;
      if (compRows.length) {
        compId = Number(compRows[0].id);
      } else {
        const [insComp] = await conn.query(
          `INSERT INTO companies (
             owner_user_id, company_name, tax_id, business_type, address, province,
             contact_person, contact_phone, contact_email, is_verified, verified_by_user_id, verified_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ${c.verified ? 'NOW()' : 'NULL'})`,
          [
            ownerId,
            c.companyName,
            c.taxId,
            c.businessType,
            c.address,
            c.province,
            c.contactPerson,
            c.contactPhone,
            c.loginId,
            c.verified,
            c.verified ? dveId : null,
          ]
        );
        compId = Number(insComp.insertId);
      }
      companyIdByLogin.set(c.loginId, compId);
    }

    // Seed postings across all 14 departments
    const postingIdByTitle = new Map();
    for (const p of POSTING_SEEDS) {
      const companyId = companyIdByLogin.get(p.companyLogin);
      const deptId = deptByCode.get(p.dept);
      if (!companyId || !deptId) continue;

      const [existingPost] = await conn.query(
        `SELECT id FROM internship_postings WHERE company_id = ? AND title = ? AND academic_term_id = ? LIMIT 1`,
        [companyId, p.title, termId]
      );
      if (existingPost.length) {
        postingIdByTitle.set(p.title, Number(existingPost[0].id));
      } else {
        const [insPost] = await conn.query(
          `INSERT INTO internship_postings (
             company_id, department_id, academic_term_id, title, description, requirements,
             work_location, allowance_info, slots, filled_slots, status, application_deadline
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'OPEN', '2026-11-30')`,
          [companyId, deptId, termId, p.title, p.desc, p.req, p.loc, p.allow, p.slots]
        );
        postingIdByTitle.set(p.title, Number(insPost.insertId));
      }
    }

    // Seed applications across lifecycle stages
    const APP_SEEDS = [
      { code: '67219010006', title: 'ช่างเทคนิคฝึกหัด (IT Support & Network)', status: 'PENDING_ADVISOR_PARENT', adv: 'PENDING', par: 'PENDING', comp: 'PENDING', dve: 'PENDING', locked: 0 },
      { code: '67219010007', title: 'ช่างเทคนิคฝึกหัด (IT Support & Network)', status: 'PENDING_COMPANY', adv: 'APPROVED', par: 'APPROVED', comp: 'PENDING', dve: 'PENDING', locked: 0 },
      { code: '67219010008', title: 'นักศึกษาฝึกงานซ่อมบำรุงคอมพิวเตอร์และเซิร์ฟเวอร์', status: 'PENDING_COMPANY', adv: 'APPROVED', par: 'APPROVED', comp: 'PENDING', dve: 'PENDING', locked: 0 },
      { code: '67219010009', title: 'ผู้ช่วยดูแลระบบคลาวด์และศูนย์ข้อมูล (Data Center)', status: 'PENDING_DVE', adv: 'APPROVED', par: 'APPROVED', comp: 'APPROVED', dve: 'PENDING', locked: 0 },
      { code: '67219010010', title: 'นักศึกษาฝึกงานพัฒนาเว็บและฐานข้อมูล MySQL', status: 'APPROVED_COMPLETED', adv: 'APPROVED', par: 'APPROVED', comp: 'APPROVED', dve: 'APPROVED', locked: 1 },
      { code: '67219010011', title: 'ช่างเทคนิคซ่อมบำรุงรถยนต์และระบบ EV เบื้องต้น', status: 'APPROVED_COMPLETED', adv: 'APPROVED', par: 'APPROVED', comp: 'APPROVED', dve: 'APPROVED', locked: 1 },
      { code: '67219010012', title: 'นักศึกษาฝึกงานสายประกอบและทดสอบเครื่องยนต์', status: 'PENDING_DVE', adv: 'APPROVED', par: 'APPROVED', comp: 'APPROVED', dve: 'PENDING', locked: 0 },
      { code: '67219010013', title: 'ช่างไฟฟ้ากำลังติดตั้งตู้คอนโทรลและระบบโซลาร์', status: 'APPROVED_COMPLETED', adv: 'APPROVED', par: 'APPROVED', comp: 'APPROVED', dve: 'APPROVED', locked: 1 },
      { code: '67219010014', title: 'ช่างเทคนิคเมคคาทรอนิกส์และเขียนโปรแกรม PLC', status: 'APPROVED_COMPLETED', adv: 'APPROVED', par: 'APPROVED', comp: 'APPROVED', dve: 'APPROVED', locked: 1 },
      { code: '67219010015', title: 'เจ้าหน้าที่ฝึกหัดบริหารคลังสินค้าและตู้คอนเทนเนอร์', status: 'APPROVED_COMPLETED', adv: 'APPROVED', par: 'APPROVED', comp: 'APPROVED', dve: 'APPROVED', locked: 1 },
      { code: '67219010016', title: 'ช่างเทคนิคติดตั้งอุปกรณ์ IoT และ CCTV', status: 'PENDING_DVE', adv: 'APPROVED', par: 'APPROVED', comp: 'APPROVED', dve: 'PENDING', locked: 0 },
      { code: '67219010017', title: 'ช่างเชื่อมประกอบโครงสร้างเหล็ก (MIG/TIG/SMAW)', status: 'REVISION_REQUESTED', adv: 'REVISION_REQUESTED', par: 'PENDING', comp: 'PENDING', dve: 'PENDING', locked: 0, reason: 'กรุณาระบุเบอร์โทรศัพท์ผู้ติดต่อฉุกเฉินสำรองเพิ่มเติม' },
      { code: '67219010018', title: 'ช่างเทคนิคซ่อมบำรุงระบบขนส่งทางรางและรางประแจ', status: 'APPROVED_COMPLETED', adv: 'APPROVED', par: 'APPROVED', comp: 'APPROVED', dve: 'APPROVED', locked: 1 },
      { code: '67219010006', title: 'นักศึกษาฝึกงานเทคโนโลยีดิจิทัลและเอกสารสำนักงาน', status: 'PENDING_ADVISOR_PARENT', adv: 'APPROVED', par: 'PENDING', comp: 'PENDING', dve: 'PENDING', locked: 0 },
    ];

    let firstAppId = null;
    for (const a of APP_SEEDS) {
      const stuId = studentIdByCode.get(a.code);
      const postId = postingIdByTitle.get(a.title);
      if (!stuId || !postId) continue;

      const [existingApp] = await conn.query(
        `SELECT id FROM applications WHERE student_user_id = ? AND posting_id = ? AND academic_term_id = ? LIMIT 1`,
        [stuId, postId, termId]
      );

      let appId;
      if (existingApp.length) {
        appId = Number(existingApp[0].id);
      } else {
        const [insApp] = await conn.query(
          `INSERT INTO applications (
             student_user_id, posting_id, academic_term_id, status,
             advisor_status, parent_status, company_status, dve_status,
             internship_start_date, internship_end_date,
             emergency_contact_name, emergency_contact_phone, parent_address,
             student_note, resume_url_snapshot, rejection_or_revision_reason, is_locked,
             submitted_at, completed_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, '2026-11-01', '2027-02-28',
                     'ผู้ปกครองนักเรียน', '0812345678', 'ต.บ้านสวน อ.เมือง จ.ชลบุรี',
                     'ขอความอนุเคราะห์พิจารณาเข้าฝึกงานภาคเรียน 2/2569',
                     'http://localhost:4000/uploads/resumes/9f284547-ac69-4ce1-a63d-f3caa2dec33e.pdf',
                     ?, ?, NOW(), ${a.status === 'APPROVED_COMPLETED' ? 'NOW()' : 'NULL'})`,
          [stuId, postId, termId, a.status, a.adv, a.par, a.comp, a.dve, a.reason || null, a.locked]
        );
        appId = Number(insApp.insertId);

        if (a.status === 'APPROVED_COMPLETED') {
          await conn.query(
            `UPDATE internship_postings
             SET filled_slots = LEAST(slots, filled_slots + 1)
             WHERE id = ?`,
            [postId]
          );
        }
      }
      if (!firstAppId) firstAppId = appId;
    }

    // Seed sample notifications if user currently has none
    const notifSamples = [
      [demoStudentId, 'ยินดีต้อนรับสู่ระบบฝึกงาน ภาคเรียน 2/2569', 'คำขอฝึกงานของคุณถูกส่งไปยังครูที่ปรึกษาและผู้ปกครองแล้ว', firstAppId, 0],
      [advisorItId, 'มีคำขอฝึกงานรอตรวจสอบ (ด่านที่ 1)', 'นายสมชาย ใจดี ยื่นคำขอฝึกงานตำแหน่ง IT Support & Network', firstAppId, 0],
      [parentId, 'คำขอฝึกงานบุตรหลานรอการอนุมัติ', 'กรุณาตรวจสอบรายละเอียดและลงนามอนุมัติคำขอของ นายสมชาย ใจดี', firstAppId, 0],
      [dveId, 'มีคำขอผ่านสถานประกอบการรอออกเอกสาร PDF', 'มีคำขอสถานะ PENDING_DVE รอเจ้าหน้าที่ทวิภาคีพิจารณา 3 รายการ', null, 0],
      [adminId, 'มีสถานประกอบการใหม่รอยืนยันตัวตน', 'มีสถานประกอบการลงทะเบียนใหม่รอตรวจสอบจำนวน 3 แห่ง', null, 0],
    ];
    for (const [uid, title, message, relAppId, isRead] of notifSamples) {
      const [cntRows] = await conn.query(`SELECT COUNT(*) AS cnt FROM notifications WHERE user_id = ?`, [uid]);
      if (Number(cntRows[0].cnt) === 0) {
        await conn.query(
          `INSERT INTO notifications (user_id, title, message, related_application_id, is_read)
           VALUES (?, ?, ?, ?, ?)`,
          [uid, title, message, relAppId, isRead]
        );
      }
    }

    const [[compCount]] = await conn.query(`SELECT COUNT(*) AS total, SUM(is_verified = 1) AS verified FROM companies`);
    const [[postCount]] = await conn.query(`SELECT COUNT(*) AS total, SUM(slots - filled_slots) AS open_slots FROM internship_postings WHERE status = 'OPEN'`);
    const [[appCount]] = await conn.query(`SELECT COUNT(*) AS total, SUM(status = 'APPROVED_COMPLETED') AS approved FROM applications`);
    const [[stuCount]] = await conn.query(`SELECT COUNT(*) AS total FROM student_profiles`);

    return { compCount, postCount, appCount, stuCount };
  });

  console.log('[db:seed-rich] Completed successfully:', JSON.stringify(result));
}

main()
  .then(() => pool.end())
  .catch(async (err) => {
    console.error('[db:seed-rich] Failed:', err.message);
    await pool.end();
    process.exit(1);
  });
