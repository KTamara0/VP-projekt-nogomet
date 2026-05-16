const margin = { top: 40, right: 30, bottom: 60, left: 60 };
const width = 450 - margin.left - margin.right;
const height = 400 - margin.top - margin.bottom;

let xScale, yScale, xHist, yHist;
let statsByTeam = [];

const yearBins = [1993, 1996, 1999, 2002, 2005, 2008, 2011, 2014, 2017, 2020, 2023];
const binLabels = ["93-96", "96-99", "99-02", "02-05", "05-08", "08-11", "11-14", "14-17", "17-20", "20-23"];

const svgMap = d3.select("#map").append("g").attr("transform", `translate(30,30)`);
const svgScatter = d3.select("#scatter").append("g").attr("transform", `translate(${margin.left},${margin.top})`);
const svgHist = d3.select("#histogram").append("g").attr("transform", `translate(${margin.left},${margin.top})`);

const tooltip = d3.select("body")
    .append("div")
    .attr("class", "tooltip")
    .style("opacity", 0);

Promise.all([
    d3.json("https://raw.githubusercontent.com/holtzy/D3-graph-gallery/master/DATA/world.geojson"),
    d3.csv("fifa_matches.csv")
]).then(function ([geoData, csvData]) {
    const teamStatsMap = new Map();

    csvData.forEach(d => {
        d.home_score = +d.home_score;
        d.away_score = +d.away_score;
        
        const year = d.date ? parseInt(d.date.split("-")[0]) : 0;
        d.match_year = year;
    });

    csvData.forEach(d => {
        if (d.match_year < 1993 || d.match_year >= 2023) return;

        if (!teamStatsMap.has(d.home_team)) {
            teamStatsMap.set(d.home_team, { 
                team: d.home_team, scored: 0, conceded: 0, matches: 0,
                yearlyGoals: new Array(10).fill(0) 
            });
        }
        let h = teamStatsMap.get(d.home_team);
        h.scored += d.home_score;
        h.conceded += d.away_score;
        h.matches += 1;

        if (!teamStatsMap.has(d.away_team)) {
            teamStatsMap.set(d.away_team, { 
                team: d.away_team, scored: 0, conceded: 0, matches: 0,
                yearlyGoals: new Array(10).fill(0) 
            });
        }
        let a = teamStatsMap.get(d.away_team);
        a.scored += d.away_score;
        a.conceded += d.home_score;
        a.matches += 1;

        for (let i = 0; i < yearBins.length - 1; i++) {
            if (d.match_year >= yearBins[i] && d.match_year < yearBins[i+1]) {
                h.yearlyGoals[i] += d.home_score;
                a.yearlyGoals[i] += d.away_score;
                break;
            }
        }
    });

    statsByTeam = Array.from(teamStatsMap.values());
    const matchesPerCountry = d3.rollup(csvData, v => v.length, d => d.country);

    xScale = d3.scaleLinear().domain([0, d3.max(statsByTeam, d => d.scored)]).range([0, width]);
    yScale = d3.scaleLinear().domain([0, d3.max(statsByTeam, d => d.conceded)]).range([height, 0]);
    
    xHist = d3.scaleBand().domain(binLabels).range([0, width]).padding(0.1);
    const maxGoalsInAnyBin = d3.max(statsByTeam, t => d3.max(t.yearlyGoals)) || 20;
    yHist = d3.scaleLinear().domain([0, maxGoalsInAnyBin]).range([height, 0]);

    svgScatter.append("g").attr("transform", `translate(0,${height})`).call(d3.axisBottom(xScale));
    svgScatter.append("g").call(d3.axisLeft(yScale));
    
    svgScatter.append("text")
        .attr("text-anchor", "end")
        .attr("x", width / 2 + margin.left)
        .attr("y", height + margin.bottom - 20)
        .style("font-size", "12px")
        .text("Postignuti golovi");

    svgScatter.append("text")
        .attr("text-anchor", "end")
        .attr("transform", "rotate(-90)")
        .attr("y", -margin.left + 20)
        .attr("x", -height / 2 + margin.top)
        .style("font-size", "12px")
        .text("Primljeni golovi");
    
    svgHist.append("g").attr("transform", `translate(0,${height})`).call(d3.axisBottom(xHist));
    svgHist.append("g").call(d3.axisLeft(yHist));
    
    svgHist.append("text")
        .attr("text-anchor", "end")
        .attr("x", width / 2 + margin.left)
        .attr("y", height + margin.bottom - 20)
        .style("font-size", "12px")
        .text("Vremenski intervali (Godine)");

    svgHist.append("text")
        .attr("text-anchor", "end")
        .attr("transform", "rotate(-90)")
        .attr("y", -margin.left + 20)
        .attr("x", -height / 2 + margin.top)
        .style("font-size", "12px")
        .text("Broj postignutih golova");

    const projection = d3.geoMercator().scale(70).translate([250, 200]);
    const path = d3.geoPath().projection(projection);
    const colorMap = d3.scaleSequential(d3.interpolateGreens).domain([0, 100]);

    d3.select("#map").on("click", function(event) {
        if (event.target.tagName === "svg") {
            resetVisualization();
        }
    });

    svgMap.selectAll("path")
        .data(geoData.features)
        .enter().append("path")
        .attr("d", path)
        .attr("class", "country-path")
        .attr("fill", d => {
            const count = matchesPerCountry.get(d.properties.name) || 0;
            return count > 0 ? colorMap(count) : "#ccc";
        })
        .style("stroke", "#fff")
        .style("stroke-width", 0.5)
        .style("cursor", "pointer")
        
        .on("mouseover", function(event, d) {
            tooltip.transition().duration(200).style("opacity", 1);
            tooltip.html(d.properties.name)
                .style("left", (event.pageX + 15) + "px")
                .style("top", (event.pageY - 15) + "px");
            
            d3.select(this).style("stroke", "#FF8C00").style("stroke-width", 2);
        })
        .on("mousemove", function(event) {
            tooltip.style("left", (event.pageX + 15) + "px")
                .style("top", (event.pageY - 15) + "px");
        })
        .on("mouseout", function() {
            tooltip.transition().duration(300).style("opacity", 0);
            if (d3.select(this).attr("data-selected") !== "true") {
                d3.select(this).style("stroke", "#fff").style("stroke-width", 0.5);
            }
        })
        .on("click", function(event, d) {
            event.stopPropagation();
            const selectedName = d.properties.name;

            svgMap.selectAll("path").attr("data-selected", "false");
            d3.select(this).attr("data-selected", "true");

            svgMap.selectAll("path")
                .transition().duration(300)
                .style("stroke", p => p.properties.name === selectedName ? "#FF8C00" : "#fff")
                .style("stroke-width", p => p.properties.name === selectedName ? 3 : 0.5)
                .style("opacity", p => p.properties.name === selectedName ? 1 : 0.7);

            const countryStats = statsByTeam.find(t => t.team === selectedName);
            const topTeam = [...statsByTeam].sort((a, b) => b.scored - a.scored)[0];
            if (countryStats) {
                const avg = (countryStats.scored / countryStats.matches).toFixed(2);
                const topAvg = (topTeam.scored / topTeam.matches).toFixed(2);
                const goloviRazlika = topTeam.scored - countryStats.scored;
                
                d3.select("#info-content").html(`
                    <div style="border-left: 5px solid #FF8C00; padding-left: 10px;">
                        <p><b>Reprezentacija:</b> <span style="font-size: 1.2em; color: #2E8B57;">${selectedName}</span></p>
                        <p><b>Ukupno utakmica:</b> ${countryStats.matches}</p>
                        <p><b>Zabijeni golovi:</b> ${countryStats.scored}</p>
                        <p><b>Primljeni golovi:</b> ${countryStats.conceded}</p>
                        <p><b>Prosjek:</b> ${avg} gol/utak</p>
                    </div>
                    <div style="border-left: 5px solid #2E8B57; padding-left: 10px; background-color: #f9f9f9; padding-top: 5px; padding-bottom: 5px; margin-top: 10px;">
                        <p style="margin: 2px 0; color: #2E8B57;"><b>Globalni lider: ${topTeam.team}</b></p>
                        <p style="margin: 2px 0;">Najviše golova u bazi: <b>${topTeam.scored}</b> (Prosjek: ${topAvg})</p>
                        <p style="margin: 2px 0; font-size: 0.9em; color: #666;"><i>${selectedName} ima ${goloviRazlika} golova manje od lidera.</i></p>
                    </div>
                `);
                
                updateHistogram(countryStats.yearlyGoals);
            } else {
                d3.select("#info-content").html(`
                    <div style="padding: 10px; color: #666;">
                        <p>Reprezentacija: <b>${selectedName}</b></p>
                        <p>Nema podataka za ovu državu u bazi.</p>
                    </div>
                `);
                updateHistogram(new Array(10).fill(0));
            }

            svgScatter.selectAll(".dot")
                .transition().duration(800)
                .attr("r", t => t.team === selectedName ? 12 : 6)
                .attr("fill", t => t.team === selectedName ? "#FF8C00" : "#4CBB17")
                .style("opacity", t => t.team === selectedName ? 1 : 0.3);
        });
    updateScatter(statsByTeam);
    
    const globalTotalGoals = new Array(10).fill(0);
    statsByTeam.forEach(t => {
        t.yearlyGoals.forEach((g, i) => globalTotalGoals[i] += g);
    });
    const globalAvgGoals = globalTotalGoals.map(g => Math.round(g / statsByTeam.length));
    updateHistogram(globalAvgGoals);
    
    const topTeam = [...statsByTeam].sort((a, b) => b.scored - a.scored)[0];
    d3.select("#info-content").html(`
        <p>Trenutni rekorder po broju golova: <b>${topTeam.team}</b> (${topTeam.scored} golova).</p>
        <p><i>Odaberite državu na karti kako biste vidjeli njezinu povijesnu distribuciju golova kroz godine.</i></p>
    `);

}).catch(err => console.error(err));


function updateScatter(data) {
    const dots = svgScatter.selectAll(".dot").data(data, d => d.team);

    dots.exit().transition().duration(500).attr("r", 0).remove();

    const enterDots = dots.enter().append("circle")
        .attr("class", "dot")
        .attr("r", 0)
        .attr("fill", "#4CBB17")
        .attr("stroke", "#fff")
        .attr("stroke-width", 1)
        .style("cursor", "pointer")
        .attr("cx", d => xScale(d.scored))
        .attr("cy", d => yScale(d.conceded));

    enterDots.merge(dots)
    .on("mouseover", function(event, d) {
            tooltip.transition().duration(200).style("opacity", 1);
            tooltip.html(`
                <b>${d.team}</b><br/>
                Zabijeno: ${d.scored}<br/>
                Primljeno: ${d.conceded}
            `)
            .style("left", (event.pageX + 10) + "px")
            .style("top", (event.pageY - 10) + "px");

            d3.select(this)
                .transition().duration(200)
                .attr("r", 10)
                .attr("stroke", "#FF8C00")
                .attr("stroke-width", 2);
        })
        .on("mousemove", function(event) {
            tooltip.style("left", (event.pageX + 10) + "px")
                   .style("top", (event.pageY - 10) + "px");
        })
        .on("mouseout", function(event, d) {
            tooltip.transition().duration(500).style("opacity", 0);
            const isSelected = d3.select(this).attr("r") == 12;
            
            d3.select(this)
                .transition().duration(200)
                .attr("r", isSelected ? 12 : 6)
                .attr("stroke", isSelected ? "#FF8C00" : "#fff")
                .attr("stroke-width", isSelected ? 2 : 1);
        })
        .transition().duration(800)
        .attr("r", 6)
        .attr("cx", d => xScale(d.scored))
        .attr("cy", d => yScale(d.conceded));
}

function updateHistogram(data) {
    const bars = svgHist.selectAll(".bar").data(data);
    bars.exit().remove();

    const enterBars = bars.enter().append("rect")
        .attr("class", "bar")
        .attr("fill", "#4CBB17")
        .attr("stroke", "#ffffff")
        .attr("x", (d, i) => xHist(binLabels[i]))
        .attr("width", xHist.bandwidth()) 
        .attr("y", height)
        .attr("height", 0);

    enterBars.merge(bars)
        .on("mouseover", function(event, d, i) {
            tooltip.transition().duration(200).style("opacity", 1);
            tooltip.html(`Zabijeni golovi: <b>${d}</b>`)
                .style("left", (event.pageX + 10) + "px")
                .style("top", (event.pageY - 10) + "px");
            d3.select(this).attr("fill", "#FF8C00");
        })
        .on("mouseout", function() {
            tooltip.transition().duration(500).style("opacity", 0);
            d3.select(this).attr("fill", "#4CBB17");
        })
        .transition().duration(750)
        .attr("x", (d, i) => xHist(binLabels[i]))
        .attr("width", xHist.bandwidth())
        .attr("y", d => yHist(d))
        .attr("height", d => height - yHist(d));
}

function resetVisualization() {
    svgMap.selectAll("path")
        .attr("data-selected", "false")
        .transition().duration(500)
        .style("stroke", "#fff")
        .style("stroke-width", 0.5)
        .style("opacity", 1);

    svgScatter.selectAll(".dot")
        .transition().duration(500)
        .attr("r", 6)
        .attr("fill", "#4CBB17")
        .style("opacity", 0.8);

    const globalTotalGoals = new Array(10).fill(0);
    statsByTeam.forEach(t => {
        t.yearlyGoals.forEach((g, i) => globalTotalGoals[i] += g);
    });
    const globalAvgGoals = globalTotalGoals.map(g => Math.round(g / statsByTeam.length));
    updateHistogram(globalAvgGoals); 

    const topTeam = [...statsByTeam].sort((a, b) => b.scored - a.scored)[0];
    d3.select("#info-content").html(`
        <p>Trenutni rekorder po broju golova: <b>${topTeam.team}</b> (${topTeam.scored} golova).</p>
        <p><i>Odaberite drugu državu na karti za detalje.</i></p>
    `);
}