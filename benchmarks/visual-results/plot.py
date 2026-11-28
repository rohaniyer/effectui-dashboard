"""Render standalone figures from the archived raw benchmark files."""
from pathlib import Path
import json
from math import ceil
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from PIL import Image

out = Path(__file__).resolve().parent
def read(path):
    return json.loads(path.read_text())
def quant(values, p):
    return sorted(values)[ceil(p*len(values))-1]
names = ["Dashboard element 0.1.0", "React DOM 19.1.1", "Preact 10.27.1", "D3 Selection 3.0.0", "OpenUI React Lang 1.1.1"]
navy, blue, orange = "#183247", "#007c80", "#ad541f"
plt.rcParams.update({"font.size":11,"axes.spines.top":False,"axes.spines.right":False,"axes.edgecolor":"#abc0c7","text.color":navy,"axes.labelcolor":navy,"xtick.color":navy,"ytick.color":navy})
def figure(title, subtitle, footer, size=(14,7)):
    f=plt.figure(figsize=size,facecolor="white")
    f.text(.04,.935,title,fontsize=22,weight="bold")
    f.text(.04,.875,subtitle,fontsize=12)
    f.text(.04,.04,footer,fontsize=10,linespacing=1.6)
    return f
def save(f,name):
    p=out/(name+".png")
    f.savefig(p,dpi=160)
    plt.close(f)
    with Image.open(p) as im: im.verify()
def comparisons(f, data, labels, panels, left=.19, bottom=.24):
    axes=f.subplots(1,len(panels),sharey=True,squeeze=False)[0]
    f.subplots_adjust(left=left,right=.97,top=.76,bottom=bottom,wspace=.28)
    for ax,(key,title) in zip(axes,panels):
        vals=[row.get(key) for row in data]
        maximum=max(v[1] for v in vals if v)
        ax.set_xlim(0,maximum*1.48)
        for y,v in enumerate(vals):
            if v is None:
                ax.text(.02*maximum,y,"Unavailable",va="center",color="#566b77");continue
            a,b=v
            ax.hlines(y,0,b,color="#cadbde",lw=6)
            ax.plot(b,y,"|",ms=14,color=navy)
            ax.plot(a,y,"o",ms=8,color=blue)
            ax.text(b+.035*maximum,y,f"{a:.2f} / {b:.2f}",va="center",fontsize=9)
        ax.set_title(title,loc="left",weight="bold",fontsize=13)
        ax.set_xlabel("Milliseconds")
        ax.set_yticks(range(len(labels)),labels)
        ax.grid(axis="x",alpha=.16);ax.set_axisbelow(True)
    axes[0].set_ylim(len(labels)-.5,-.5)

live=read(out.parent/"results-live-comparison.json")
f=figure("Traverse live updates before and after","12 panels  ·  14 days  ·  32 packets coalesced into one commit  ·  lower is better",
         "Node 22.19.0 / jsdom 20.0.3  ·  Apple M3 Pro, Darwin arm64  ·  6 alternating process pairs × 100 bursts per build and workload; 8 warmups each.\nBuilds: archived v0.1.0 (bfdff359) and candidate 0.1.0 (d467c5d9). Mutations counted on a separate diagnostic burst in each pair.",(14,8))
axes=f.subplots(2,2,gridspec_kw={"width_ratios":[1.7,1]})
f.subplots_adjust(left=.14,right=.93,top=.73,bottom=.21,wspace=.42,hspace=.75)
for row,((_,w),title) in enumerate(zip(live["workloads"].items(),["Live readings","Live + station change"])):
    ax,bx=axes[row]
    med=[]; mutations=[]
    for k,color in zip(["baseline","candidate"],[orange,blue]):
        runs=[r[k] for r in w["runs"]]
        raw=sum([r["samples_ms"] for r in runs],[])
        s=w["summary"][k]
        assert len(raw)==s["samples"]==600
        assert abs(quant(raw,.95)-s["p95_ms"])<.001
        med.append([r["median_ms"] for r in runs]);mutations.append(runs[0]["mutations"])
        assert len({r["mutations"] for r in runs})==1
    for i,(a,b) in enumerate(zip(*med)):
        ax.plot([a,b],[i,i],color="#aebfc5",lw=2)
    for v,c in zip(med,[orange,blue]):ax.scatter(v,range(6),color=c,s=37,zorder=3)
    ax.set(xlim=(0,3),yticks=range(6),yticklabels=range(1,7),ylabel="Process pair",xlabel="Process median (ms)");ax.invert_yaxis()
    ax.set_title(title,loc="left",weight="bold")
    sums=list(w["summary"].values())
    ax.set_title(title+"    |    Pooled median / p95 (ms)\n"+"   →   ".join(f"{s['median_ms']:.3f} / {s['p95_ms']:.3f}" for s in sums),loc="left",fontsize=11)
    bx.barh([1,0],mutations,color=[orange,blue],height=.48)
    bx.set(yticks=[1,0],yticklabels=["Release","Candidate"],xlim=(0,400),xlabel="Subtree mutations per burst")
    bx.set_title("Diagnostic DOM changes",loc="left",weight="bold")
    for y,v in zip([1,0],mutations):bx.text(v+6,y,str(v),va="center")
f.text(.14,.81,"● Release",color=orange);f.text(.22,.81,"● Candidate",color=blue)
save(f,"live-pairs")
chrome=read(out.parent/"results-traverse-chrome.json")["report"]
rows=[]
for r in chrome["renderers"].values():
    row={}
    for k,s in r["summary"].items():
        raw=r["raw"][k];assert len(raw)==s["samples"]
        row[k]=(s["median_ms"],s["p95_ms"])
        assert np.isclose(np.median(raw),row[k][0]) and np.isclose(quant(raw,.95),row[k][1])
    rows.append(row)
f=figure("Traverse in Chrome across five renderers","12 panels  ·  32 packets per burst  ·  alternating stations  ·  dot = median, tick = p95  ·  lower synchronous time is better",
    "Chrome 158.0.8127.88 headless / macOS 14.5 arm64 / Apple M3 Pro  ·  1280 × 900, DPR 1, reduced motion. One traced run, fixed order.\n36 bursts + 144 pointer transitions per renderer after 6 warmup bursts. Custom widgets; full Effect UI host and physical display latency unavailable.",(16,7))
comparisons(f,rows,names,[("burst_commit_ms","Burst to DOM commit"),("hover_dispatch_ms","Pointer dispatch"),("burst_frame_interval_ms","Burst frame interval"),("hover_frame_interval_ms","Hover frame interval")],left=.155)
save(f,"chrome-renderers")
js=read(out.parent/"results-jsdom.json")
rows=[]
for key in ["element","react","preact","d3","openui"]:
    row={}
    for k,s in js["summary"].get(key,{}).items():
        raw=sum([r["raw"][key][k] for r in js["trials"]],[])
        assert len(raw)==144
        row[k]=(s["p50_ms"],s["p95_ms"])
        assert all(abs(quant(raw,p)-v)<.001 for p,v in zip([.5,.95],row[k]))
    rows.append(row)
f=figure("Three-panel dashboard in jsdom","Sum, sampled line, 25-row table  ·  dot = median, tick = p95  ·  lower is better",
    "Node 22.19.0 / jsdom 20.0.3 / Darwin arm64 / Apple M3 Pro. Three fresh processes × 48 samples per operation, 8 warmups per process.\nShared validation and projection through DOM commit. Browser layout, paint and the Effect UI host excluded. OpenUI unavailable in the recorded run.")
comparisons(f,rows,names,[("mount","Mount 10,000 rows"),("refresh","Refresh 10,000 rows"),("filter","Filter to 1,000 rows")])
save(f,"three-panel")
line=read(out/"line-results.json")
rows=[]
for k in ["element","echarts"]:
    raw=sum([r[k]["samples"] for r in line["runs"]],[])
    assert len(raw)==400 and all(r[k]["checked"]==125 for r in line["runs"])
    rows.append({"update":(np.median(raw),quant(raw,.95))})
f=figure("One SVG trend with Apache ECharts","Renderer update from identical precomputed 10,000-row projections  ·  dot = median, tick = p95  ·  lower is better",
    f"{line['browser']} headless / {line['cpu']} / {line['platform']} {line['kernel']}. Four fresh browsers, alternating order, 100 updates + 25 warmups each.\n1000 × 160 SVG; geometry checked each update. Timer steps ≈0.1 ms; element median approaches resolution. Mount, projection and paint excluded.",(13,5))
comparisons(f,rows,["Dashboard element "+line["element"],"Apache ECharts "+line["echarts"]],[("update","Synchronous update")],left=.22,bottom=.34)
save(f,"echarts-line")
grid=read(out/"grid-results.json")
rows=[]
for k in ["react","grid"]:
    row={}
    for metric in ["burst_commit_ms","hover_dispatch_ms"]:
        raw=sum([run["renderers"][k]["raw"][metric] for run in grid["runs"]],[])
        assert len(raw)==(72 if metric=="burst_commit_ms" else 288)
        assert all(run["renderers"][k]["verified"]["commits"]==43 for run in grid["runs"])
        row[metric]=(np.median(raw),quant(raw,.95))
    rows.append(row)
f=figure("Traverse with a React dashboard layout package","Same 12 React widgets and verification  ·  32-packet bursts with station changes  ·  dot = median, tick = p95  ·  lower is better",
    f"{grid['browser']} headless / {grid['cpu']} / Darwin {grid['kernel']}. Two fresh browsers in opposite order; 72 bursts + 288 transitions per adapter.\n1280 × 900, DPR 1, reduced motion; 6 warmups per browser. Fixed grid, drag and resize disabled. Times end at synchronous DOM commit or dispatch.")
comparisons(f,rows,["React DOM "+grid["react"],"React DOM "+grid["react"]+"\n+ React Grid Layout "+grid["grid"]],[("burst_commit_ms","Burst to DOM commit"),("hover_dispatch_ms","Pointer dispatch")])
save(f,"react-dashboard-grid")
