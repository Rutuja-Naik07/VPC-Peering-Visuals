const steps=[
{t:"Two societies, three buildings",k:"START HERE",status:"Societies built",a:["vpc1","vpc2","vpc3"],packet:[24,38],p1:"not built yet",p2:"not built yet",
 plain:"Ravi's society has Building 1 and Building 2. The neighbour society has Building 3. Today, nobody can visit privately — every gate is closed.",
 tech:"Your account: VPC 1 + VPC 2. Third-party account: VPC 3. VPCs are isolated by default.",
 watch:"All three buildings light up. Both bridges are still missing — that is the problem we will fix.",
 term:"aws ec2 describe-vpcs"},
{t:"Check the house numbers first",k:"BEFORE THE BRIDGE",status:"Address check",a:["vpc1","vpc2","vpc3"],packet:[46,30],p1:"not built yet",p2:"not built yet",
 plain:"Before building a bridge, check every society's address range. If two societies use the same house numbers, the postman gets confused.",
 tech:"CIDR check: VPC 1 = 10.0.0.0/16, VPC 2 = 10.1.0.0/16, VPC 3 = 10.2.0.0/16. No overlap, so peering is allowed.",
 watch:"Read the CIDR under each building: 10.0, 10.1, 10.2 — all different. Green signal.",
 term:"terraform plan  # check cidr_block values"},
{t:"Ravi asks for a private bridge",k:"THE REQUEST",status:"Bridge 1 requested",a:["vpc1","peer1","vpc3"],packet:[52,28],p1:"pending-acceptance ⏳",p2:"not built yet",
 plain:"Ravi sends a request: “Can Building 1 have a private bridge to your Building 3?” The bridge is not open yet — the neighbour must agree.",
 tech:"VPC peering connection request: VPC 1 (requester) → VPC 3 (accepter, third-party account). Status: pending-acceptance.",
 watch:"Bridge 1 lights up with a waiting label. The letter travels from VPC 1 towards VPC 3.",
 term:'resource "aws_vpc_peering_connection" "vpc1_vpc3" {\n  vpc_id        = aws_vpc.vpc1.id\n  peer_vpc_id   = "vpc-xxxx"  # VPC 3\n  peer_owner_id = "third-party-account-id"\n}'},
{t:"The neighbour says yes",k:"THE ACCEPTANCE",status:"Bridge 1 active",a:["peer1","vpc3"],packet:[68,28],p1:"active ✓",p2:"not built yet",
 plain:"The neighbour society accepts. Now the first private bridge is officially open — but only between Building 1 and Building 3.",
 tech:"Peering accepter accepts the request. pcx status changes pending-acceptance → active.",
 watch:"Bridge 1 now says active ✓. Notice Bridge 2 is still missing — Building 2 cannot use Bridge 1.",
 term:'resource "aws_vpc_peering_connection_accepter" "accept1" {\n  vpc_peering_connection_id = aws_vpc_peering_connection.vpc1_vpc3.id\n  auto_accept               = true\n}'},
{t:"Building 2 needs its own bridge",k:"THE BIG LESSON",status:"Bridge 2 active",a:["vpc2","peer2","vpc3"],packet:[52,68],p1:"active ✓",p2:"active ✓",
 plain:"Building 2 also wants to visit Building 3. It cannot walk through Building 1. So Ravi requests a second bridge, and the neighbour accepts again.",
 tech:"Second VPC peering connection: VPC 2 ↔ VPC 3. Peering is one-to-one, never shared.",
 watch:"Bridge 2 lights up and becomes active ✓. Now the picture matches your diagram: two bridges, not one.",
 term:'resource "aws_vpc_peering_connection" "vpc2_vpc3" {\n  vpc_id      = aws_vpc.vpc2.id\n  peer_vpc_id = "vpc-xxxx"  # VPC 3\n}'},
{t:"Put signboards on both sides",k:"THE ROUTES",status:"Signboards added",a:["vpc1","vpc2","peer1","peer2","vpc3"],packet:[46,50],p1:"active ✓",p2:"active ✓",
 plain:"A bridge alone is not enough. Ravi puts signboards: “For Building 3, take the bridge.” The neighbour puts return signboards too.",
 tech:"Route tables both sides: VPC 1/2 route 10.2.0.0/16 → pcx. VPC 3 routes 10.0.0.0/16 and 10.1.0.0/16 back → pcx.",
 watch:"Everything lights up together — bridges plus signboards. This is the step most people forget.",
 term:'resource "aws_route" "to_vpc3" {\n  route_table_id            = aws_route_table.vpc1.id\n  destination_cidr_block    = "10.2.0.0/16"\n  vpc_peering_connection_id = aws_vpc_peering_connection.vpc1_vpc3.id\n}'},
{t:"Tell the gate guards",k:"THE GUARDS",status:"Guards informed",a:["vpc1","vpc3"],packet:[72,42],p1:"active ✓",p2:"active ✓",
 plain:"The bridge and signboards are ready, but the gate guards still stop strangers. Ravi tells them: “Visitors from the neighbour society are allowed.”",
 tech:"Security groups: allow the needed port / ICMP from the peer CIDR (10.2.0.0/16) in VPC 1, and back in VPC 3.",
 watch:"VPC 1 and VPC 3 light up — the two gates that must allow the visit.",
 term:"# Security group inbound\n# ICMP / app port  from  10.2.0.0/16"},
{t:"The private visit works",k:"THE TEST",status:"Private visit ✓",a:["vpc1","peer1","vpc3"],packet:[76,34],p1:"active ✓",p2:"active ✓",
 plain:"Now a flat in Building 1 visits a flat in Building 3 using only the private house number. No public road, no internet.",
 tech:"Ping the private IP in VPC 3. Traffic stays on the AWS private network through the peering connection.",
 watch:"The letter crosses Bridge 1 and reaches VPC 3. Private path works ✓",
 term:"ping 10.2.1.50   # private IP in VPC 3\n# 64 bytes: time=1.2ms ✓"},
{t:"No shortcut through the neighbour",k:"REMEMBER THIS",status:"Story complete",a:["vpc1","vpc2","vpc3"],packet:[46,50],p1:"active ✓",p2:"active ✓",
 plain:"Building 1 can visit Building 3. Building 2 can visit Building 3. But Building 1 cannot reach Building 2 by walking through the neighbour society.",
 tech:"VPC peering is NOT transitive. That is why the diagram has two peering connections. Many VPCs talking? Use Transit Gateway.",
 watch:"Both bridges stay active, but there is no path VPC 1 → VPC 3 → VPC 2. Two bridges were the answer all along.",
 term:"terraform apply\n# 2 peerings · routes both sides · done"},
];
let cur=0,timer=null;const $=id=>document.getElementById(id);
function render(){const s=steps[cur];
 $("stepPill").textContent=`Step ${cur+1} of ${steps.length}`;$("statusPill").textContent=s.status;
 $("mapLabel").textContent=`Step ${cur+1} · ${s.t}`;
 $("stepKicker").textContent=`STEP ${String(cur+1).padStart(2,"0")} · ${s.k}`;
 $("stepTitle").textContent=s.t;$("plain").textContent=s.plain;$("tech").textContent=s.tech;$("watch").textContent=s.watch;
 $("term").textContent=s.term;$("counter").textContent=`${cur+1} / ${steps.length}`;
 $("peer1state").textContent=s.p1;$("peer2state").textContent=s.p2;
 $("bar").style.width=((cur+1)/steps.length*100)+"%";
 const pk=$("packet");pk.style.left=s.packet[0]+"%";pk.style.top=s.packet[1]+"%";
 document.querySelectorAll(".node").forEach(n=>n.classList.toggle("active",s.a.includes(n.dataset.node)));
 document.querySelectorAll(".dot").forEach((d,i)=>d.classList.toggle("on",i===cur));}
function go(i){cur=Math.max(0,Math.min(steps.length-1,i));render();}
$("next").onclick=()=>go(cur+1);$("back").onclick=()=>go(cur-1);
$("play").onclick=()=>{if(timer){clearInterval(timer);timer=null;$("play").textContent="▶ Start Full Story";return;}
 $("play").textContent="⏸ Pause";go(0);
 timer=setInterval(()=>{if(cur>=steps.length-1){clearInterval(timer);timer=null;$("play").textContent="▶ Start Full Story";}else go(cur+1);},3000);};
document.querySelectorAll(".node").forEach(n=>n.onclick=()=>{const m={vpc1:2,vpc2:4,vpc3:0,peer1:2,peer2:4};go(m[n.dataset.node]??0);});
document.addEventListener("keydown",e=>{if(e.key==="ArrowRight")go(cur+1);if(e.key==="ArrowLeft")go(cur-1);});
const dots=$("dots");steps.forEach((_,i)=>{const d=document.createElement("button");d.className="dot";d.setAttribute("aria-label","Step "+(i+1));d.onclick=()=>go(i);dots.appendChild(d);});
render();
