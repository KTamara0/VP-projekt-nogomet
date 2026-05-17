const margin = { top: 40, right: 30, bottom: 60, left: 60 };
const width = 450 - margin.left - margin.right;
const height = 400 - margin.top - margin.bottom;

const pieWidth = 450, pieHeight = 350;
const radius = Math.min(pieWidth, pieHeight) / 2 - 40;
let selectedName = null; 
let currentPieLocation = "home";   

let xScale, yScale, xHist, yHist;
let statsByTeam = [];

const yearBins = [1993, 1996, 1999, 2002, 2005, 2008, 2011, 2014, 2017, 2020, 2023];
const binLabels = ["93-96", "96-99", "99-02", "02-05", "05-08", "08-11", "11-14", "14-17", "17-20", "20-23"];

const svgMap = d3.select("#map").append("g").attr("transform", `translate(30,30)`);
const svgScatter = d3.select("#scatter").append("g").attr("transform", `translate(${margin.left},${margin.top})`);
const svgHist = d3.select("#histogram").append("g").attr("transform", `translate(${margin.left},${margin.top})`);

const svgPie = d3.select("#pie-chart").append("g").attr("transform", `translate(${pieWidth / 2}, ${pieHeight / 2})`);

const tooltip = d3.select("body")
    .append("div")
    .attr("class", "tooltip")
    .style("opacity", 0);

const colorPie = d3.scaleOrdinal()
    .domain(["Pobjede", "Neriješeno", "Porazi"])
    .range(["#4CBB17", "#ccc", "#e74c3c"]);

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
                yearlyGoals: new Array(10).fill(0),
                home_stats: { wins: 0, draws: 0, losses: 0 },
                away_stats: { wins: 0, draws: 0, losses: 0 },
                neutral_stats: { wins: 0, draws: 0, losses: 0 } 
            });
        }
        let h = teamStatsMap.get(d.home_team);
        h.scored += d.home_score;
        h.conceded += d.away_score;
        h.matches += 1;

        if (!teamStatsMap.has(d.away_team)) {
            teamStatsMap.set(d.away_team, { 
                team: d.away_team, scored: 0, conceded: 0, matches: 0,
                yearlyGoals: new Array(10).fill(0),
                home_stats: { wins: 0, draws: 0, losses: 0 },
                away_stats: { wins: 0, draws: 0, losses: 0 },
                neutral_stats: { wins: 0, draws: 0, losses: 0 } 
            });
        }
        let a = teamStatsMap.get(d.away_team);
        a.scored += d.away_score;
        a.conceded += d.home_score;
        a.matches += 1;

        const isNeutral = d.neutral && (d.neutral.toString().toLowerCase() === "true" || d.neutral === "1");

        if (d.home_score > d.away_score) {
            if (isNeutral) { h.neutral_stats.wins++; a.neutral_stats.losses++; } 
            else { h.home_stats.wins++; a.away_stats.losses++; }
        } else if (d.home_score < d.away_score) {
            if (isNeutral) { h.neutral_stats.losses++; a.neutral_stats.wins++; } 
            else { h.home_stats.losses++; a.away_stats.wins++; }
        } else {
            if (isNeutral) { h.neutral_stats.draws++; a.neutral_stats.draws++; } 
            else { h.home_stats.draws++; a.away_stats.draws++; }
        }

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
            selectedName = d.properties.name;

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
                    <div class="info-columns">
                        <div class="info-col left-col">
                            <p><b>Reprezentacija:</b> <span style="font-size: 1.1em; color: #FF8C00; font-weight: bold;">${selectedName}</span></p>
                            <p><b>Ukupno utakmica:</b> ${countryStats.matches}</p>
                            <p><b>Zabijeni golovi:</b> ${countryStats.scored}</p>
                            <p><b>Primljeni golovi:</b> ${countryStats.conceded}</p>
                            <p><b>Prosjek:</b> ${avg} gol/utak</p>
                        </div>
                        
                        <div class="info-col right-col">
                            <p><b>Globalni lider:</b> <span style="font-size: 1.1em; color: #2E8B57; font-weight: bold;">${topTeam.team}</span></p>
                            <p><b>Najviše golova u bazi:</b> ${topTeam.scored}</p>
                            <p><b>Prosjek lidera:</b> ${topAvg} gol/utak</p>
                            <p style="font-size: 0.85em; color: #666; margin-top: 8px !important; font-style: italic;">
                                ${selectedName} ima ${goloviRazlika} golova manje od lidera.
                            </p>
                        </div>
                    </div>
                `);
                
                updateHistogram(countryStats.yearlyGoals);
                updatePieChart(selectedName, currentPieLocation);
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

    d3.selectAll(".pie-btn").on("click", function() {
        d3.selectAll(".pie-btn").classed("active", false).style("background", "#eee").style("color", "#333");
        d3.select(this).classed("active", true).style("background", "#FF8C00").style("color", "white");
        
        currentPieLocation = d3.select(this).attr("data-loc");
        updatePieChart(selectedName, currentPieLocation);
        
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
    updatePieChart(null, currentPieLocation); 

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
                .attr("r", 13)
                .attr("stroke", "#FF8C00")
                .attr("stroke-width", 2);
        })
        .on("mousemove", function(event) {
            tooltip.style("left", (event.pageX + 10) + "px")
                   .style("top", (event.pageY - 10) + "px");
        })
        .on("mouseout", function(event, d) {
            tooltip.transition().duration(500).style("opacity", 0);
            const isSelected = d.team === selectedName;
            
            d3.select(this)
                .transition().duration(200)
                .attr("r", isSelected ? 12 : 6)
                .attr("stroke", isSelected ? "#FF8C00" : "#fff")
                .attr("stroke-width", isSelected ? 2 : 1);
        })
        .transition().duration(800)
        .attr("r", d => d.team === selectedName ? 12 : 6)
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

function updatePieChart(countryName, locationType) {
    let pieData = [];
    
    if (countryName) {
        const countryStats = statsByTeam.find(t => t.team === countryName);
        if (countryStats) {
            const locObj = countryStats[locationType + "_stats"];
            pieData = [
                { key: "Pobjede", value: locObj.wins },
                { key: "Neriješeno", value: locObj.draws },
                { key: "Porazi", value: locObj.losses }
            ];
        }
    } else {
        let globalWins = 0, globalDraws = 0, globalLosses = 0;
        
        statsByTeam.forEach(t => {
            const locObj = t[locationType + "_stats"];
            globalWins += locObj.wins;
            globalDraws += locObj.draws;
            globalLosses += locObj.losses;
        });

        pieData = [
            { key: "Pobjede", value: globalWins },
            { key: "Neriješeno", value: globalDraws },
            { key: "Porazi", value: globalLosses }
        ];
    }

    const pie = d3.pie().value(d => d.value).sort(null);
    const arc = d3.arc().innerRadius(0).outerRadius(radius);
    const u = svgPie.selectAll("path").data(pie(pieData));

    u.join("path")
        .transition().duration(500)
        .attr("d", arc)
        .attr("fill", d => colorPie(d.data.key)) 
        .attr("stroke", "white")
        .style("stroke-width", "2px");

    const text = svgPie.selectAll("text").data(pie(pieData));
    
    text.join("text")
        .transition().duration(500)
        .attr("transform", d => `translate(${arc.centroid(d)})`)
        .style("text-anchor", "middle")
        .style("font-size", "12px")
        .style("fill", d => d.data.value > 0 ? "white" : "transparent")
        .text(d => d.data.value > 0 ? `${d.data.key}: ${d.data.value}` : "");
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
    updatePieChart(null, currentPieLocation); 
}