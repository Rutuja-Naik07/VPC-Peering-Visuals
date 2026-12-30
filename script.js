
const steps=[
 {t:"Two accounts, three VPCs",a:["vpc1","vpc2","vpc3"],now:"Your account has VPC 1 and VPC 2. A third-party account has VPC 3. Right now, none of them can talk privately.",why:"VPCs are isolated by default — that isolation is the security.",rem:"Peering = a private bridge between exactly two VPCs.",term:"aws ec2 describe-vpcs",log:"VPC1 10.0.0.0/16 · VPC2 10.1.0.0/16 · VPC3 10.2.0.0/16"},
 {t:"Check CIDRs — no overlap",a:["vpc1","vpc2","vpc3"],now:"VPC 1 = 10.0.0.0/16, VPC 2 = 10.1.0.0/16, VPC 3 = 10.2.0.0/16. No overlap, so peering is allowed.",why:"Overlapping CIDRs make routing impossible — AWS will reject the peering.",rem:"No overlap, no peering. Check CIDR first.",term:"terraform plan  # check cidr_block values",log:"CIDR check passed: 10.0 / 10.1 / 10.2 — no overlap"},
 {t:"Request peering: VPC 1 ↔ VPC 3",a:["vpc1","peer1","vpc3"],now:"From your account, request a peering connection from VPC 1 to VPC 3 in the third-party account.",why:"Cross-account peering always starts as a request from one side.",rem:"Requester asks. Accepter decides.",term:'resource "aws_vpc_peering_connection" "vpc1_vpc3" { vpc_id = aws_vpc.vpc1.id  peer_vpc_id = "vpc-xxxx"  peer_owner_id = "third-party-account-id" }',log:"pcx-111 created · status: pending-acceptance"},
 {t:"Third-party accepts",a:["peer1","vpc3"],now:"The third-party account accepts the request. The bridge VPC 1 ↔ VPC 3 becomes Active.",why:"Nobody can force a bridge into your account — acceptance is the trust step.",rem:"Pending → Active only after accept.",term:'resource "aws_vpc_peering_connection_accepter" "accept1" { vpc_peering_connection_id = aws_vpc_peering_connection.vpc1_vpc3.id  auto_accept = true }',log:"pcx-111 status: active ✓"},
 {t:"Second bridge: VPC 2 ↔ VPC 3",a:["vpc2","peer2","vpc3"],now:"VPC 2 needs its OWN peering connection to VPC 3. Request it, third-party accepts it too.",why:"Peering is NOT transitive — VPC 2 cannot ride through VPC 1 or VPC 3.",rem:"One pair = one peering connection. Always.",term:'resource "aws_vpc_peering_connection" "vpc2_vpc3" { vpc_id = aws_vpc.vpc2.id  peer_vpc_id = "vpc-xxxx" }',log:"pcx-222 created → accepted → active ✓"},
 {t:"Route tables — both sides",a:["vpc1","vpc2","peer1","peer2","vpc3"],now:"Add routes: VPC 1 & VPC 2 route 10.2.0.0/16 → pcx. VPC 3 routes 10.0.0.0/16 and 10.1.0.0/16 back → pcx.",why:"An active bridge with no routes carries zero traffic. This is the #1 peering mistake.",rem:"Active peering + routes BOTH sides = traffic flows.",term:'resource "aws_route" "to_vpc3" { route_table_id = aws_route_table.vpc1.id  destination_cidr_block = "10.2.0.0/16"  vpc_peering_connection_id = aws_vpc_peering_connection.vpc1_vpc3.id }',log:"Routes added: 10.2→pcx-111 · 10.0→pcx-111 · 10.1→pcx-222"},
 {t:"Security groups + private ping",a:["vpc1","vpc3"],now:"Allow traffic in security groups (e.g. ICMP / app port from the peer CIDR), then ping the private IP in VPC 3.",why:"Routes open the road; security groups open the gate.",rem:"Test with private IP — never public internet.",term:"ping 10.2.1.50   # private IP in VPC 3",log:"64 bytes from 10.2.1.50: time=1.2ms ✓ private path works"},
 {t:"Remember: not transitive",a:["vpc1","vpc2","vpc3"],now:"VPC 1 ↔ VPC 3 ✓ and VPC 2 ↔ VPC 3 ✓ — but VPC 1 cannot reach VPC 2 through VPC 3.",why:"That is why your diagram has TWO peering connections, not one.",rem:"Need many VPCs talking? Use Transit Gateway.",term:"terraform apply  # 2 peerings, 4+ routes, done",log:"VPC1→VPC3 ✓ · VPC2→VPC3 ✓ · VPC1→VPC2 via VPC3 ✗"},
];
let cur=0,timer=null;
const $=id=>document.getElementById(id);
function render(){
 const s=steps[cur];
 $("stepLabel").textContent=`Step ${cur+1} / ${steps.length}`;
 $("stepTitle").textContent=s.t;
 $("now").textContent=s.now; $("why").textContent=s.why; $("rem").textContent=s.rem;
 $("term").textContent="$ "+s.term; $("log").textContent=s.log;
 $("bar").style.width=((cur+1)/steps.length*100)+"%";
 document.querySelectorAll(".node").forEach(n=>{
   n.classList.toggle("active",s.a.includes(n.dataset.node));
 });
 document.querySelectorAll(".dot").forEach((d,i)=>d.classList.toggle("on",i===cur));
}
function go(i){cur=Math.max(0,Math.min(steps.length-1,i));render();}
$("next").onclick=()=>go(cur+1); $("back").onclick=()=>go(cur-1);
$("play").onclick=()=>{ if(timer){clearInterval(timer);timer=null;$("play").textContent="▶ Start Full Journey";return;}
 $("play").textContent="⏸ Pause"; go(0);
 timer=setInterval(()=>{ if(cur>=steps.length-1){clearInterval(timer);timer=null;$("play").textContent="▶ Start Full Journey";} else go(cur+1); },2600); };
document.querySelectorAll(".node").forEach(n=>n.onclick=()=>{
 const map={vpc1:2,vpc2:4,vpc3:0,peer1:2,peer2:4}; go(map[n.dataset.node]??0); });
document.addEventListener("keydown",e=>{ if(e.key==="ArrowRight")go(cur+1); if(e.key==="ArrowLeft")go(cur-1); });
const dots=$("dots"); steps.forEach((_,i)=>{const d=document.createElement("button");d.className="dot";d.onclick=()=>go(i);dots.appendChild(d);});
render();
