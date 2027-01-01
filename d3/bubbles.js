// bubble chart: median wage (x) against projected growth (y)
// size = openings per year, color = education usually needed to start

var bubSvg = d3.select("#svgBubbles")
var bubWidth = +bubSvg.attr("width")
var bubHeight = +bubSvg.attr("height")
var bubMargin = { top: 10, right: 20, bottom: 38, left: 48 }

// wages are very skewed (a few doctors make 400k+) so the x axis is a log scale
var xWage = d3.scaleLog()
    .domain([28000, 600000])
    .range([bubMargin.left, bubWidth - bubMargin.right])
var yGrowth = d3.scaleLinear()
    .domain([-37, 44])
    .range([bubHeight - bubMargin.bottom, bubMargin.top])
// sqrt so that the AREA of the circle matches the openings, not the radius
// (the domain gets set in main.js once the data is loaded)
var rOpenings = d3.scaleSqrt()
    .range([0, 30])

// very small occupations get a minimum radius so they can still be seen and hovered
function bubbleRadius(d) {
    return Math.max(2, rOpenings(d.openings))
}

function drawBubbles() {
    bubSvg.selectAll("*").remove()

    // axes
    var xAxis = d3.axisBottom(xWage)
        .tickValues([30000, 40000, 60000, 80000, 100000, 150000, 250000, 500000])
        .tickFormat(function(d) { return "$" + d / 1000 + "k" })
    var yAxis = d3.axisLeft(yGrowth)
        .tickFormat(function(d) { return d + "%" })
    bubSvg.append("g")
        .attr("transform", `translate(0,${ bubHeight - bubMargin.bottom })`)
        .call(xAxis)
    bubSvg.append("g")
        .attr("transform", `translate(${ bubMargin.left },0)`)
        .call(yAxis)
    bubSvg.append("text")
        .attr("x", bubWidth / 2)
        .attr("y", bubHeight - 5)
        .attr("text-anchor", "middle")
        .attr("font-size", "11px")
        .text("Median annual wage, 2025 (log scale)")
    bubSvg.append("text")
        .attr("x", -bubHeight / 2)
        .attr("y", 11)
        .attr("text-anchor", "middle")
        .attr("transform", "rotate(-90)")
        .attr("font-size", "11px")
        .text("Projected employment change, 2025-35")

    // reference lines for the whole economy: 3.5% growth and a $50,980 median wage
    bubSvg.append("line")
        .attr("x1", bubMargin.left).attr("x2", bubWidth - bubMargin.right)
        .attr("y1", yGrowth(allGrowth)).attr("y2", yGrowth(allGrowth))
        .attr("stroke", "#999").attr("stroke-dasharray", "4,3")
    bubSvg.append("text")
        .attr("x", bubWidth - bubMargin.right).attr("y", yGrowth(allGrowth) - 4)
        .attr("text-anchor", "end").attr("font-size", "10px").attr("fill", "#666")
        .text("all occupations: +3.5%")
    bubSvg.append("line")
        .attr("x1", xWage(allWage)).attr("x2", xWage(allWage))
        .attr("y1", bubMargin.top).attr("y2", bubHeight - bubMargin.bottom)
        .attr("stroke", "#999").attr("stroke-dasharray", "4,3")
    bubSvg.append("text")
        .attr("x", xWage(allWage) + 4).attr("y", bubMargin.top + 9)
        .attr("font-size", "10px").attr("fill", "#666")
        .text("all occupations: $50,980")

    // leave out the six occupations with no wage and anything the filters remove
    var shown = occupations.filter(function(d) { return !isNaN(d.median_wage) && passesFilter(d) })
    // biggest first so the small bubbles end up on top and can still be hovered
    shown.sort(function(a, b) { return b.openings - a.openings })

    var similar = []
    if (selectedOcc != null && similarJobs[selectedOcc] != undefined)
        similar = similarJobs[selectedOcc]

    function inFocus(d) {
        return selectedGroup == null || d.group_code == selectedGroup
    }

    bubSvg.append("g")
        .selectAll("circle")
        .data(shown)
        .join("circle")
        .attr("class", "bubble")
        .attr("cx", function(d) { return xWage(d.median_wage) })
        .attr("cy", function(d) { return yGrowth(d.change_pct) })
        .attr("r", bubbleRadius)
        // when a group is open the other groups turn grey and fade into the background
        .attr("fill", function(d) { return inFocus(d) ? eduColor(d.edu_rank) : "#bbb" })
        .attr("fill-opacity", function(d) { return inFocus(d) ? 0.75 : 0.15 })
        .attr("stroke", function(d) {
            if (d.code == selectedOcc) return "black"
            if (similar.includes(d.code)) return "#e6550d"
            return inFocus(d) ? "#444" : "none"
        })
        .attr("stroke-width", function(d) {
            return (d.code == selectedOcc || similar.includes(d.code)) ? 2.5 : 0.4
        })
        .on("mousemove", function(event, d) {
            showTooltip(event, occTooltip(d))
        })
        .on("mouseout", hideTooltip)
        .on("click", function(event, d) {
            selectOcc(d.code)
        })

    // name the 8 biggest bubbles in view, plus the selected occupation and its similar jobs
    var labeled = shown.filter(inFocus).slice(0, 8)
    for (var i = 0; i < shown.length; i++) {
        var d = shown[i]
        if ((d.code == selectedOcc || similar.includes(d.code)) && !labeled.includes(d))
            labeled.push(d)
    }
    bubSvg.append("g")
        .selectAll("text")
        .data(labeled)
        .join("text")
        .attr("x", function(d) { return xWage(d.median_wage) + bubbleRadius(d) + 2 })
        .attr("y", function(d) { return yGrowth(d.change_pct) + 3 })
        .attr("font-size", "10px")
        .attr("font-weight", function(d) { return d.code == selectedOcc ? "bold" : "normal" })
        .attr("pointer-events", "none")
        // white outline behind the letters so the names can be read on top of other bubbles
        .attr("paint-order", "stroke")
        .attr("stroke", "white")
        .attr("stroke-width", 3)
        .text(function(d) { return d.title.length > 34 ? d.title.substring(0, 33) + "." : d.title })
}

// color key for education and a size key for openings
function drawEduLegend() {
    var svg = d3.select("#svgEduLegend")
    var shortNames = ["None", "High school", "Some college", "Certificate", "Associate's", "Bachelor's", "Master's", "Doctoral"]
    // x position of each entry, spaced by hand because the names are different lengths
    var offsets = [0, 46, 114, 190, 254, 322, 388, 446]
    var g = svg.selectAll("g")
        .data(shortNames)
        .join("g")
        .attr("transform", function(d, i) { return `translate(${ offsets[i] },4)` })
    g.append("circle")
        .attr("cx", 6).attr("cy", 6).attr("r", 5)
        .attr("fill", function(d, i) { return eduColor(i + 1) })
        .attr("fill-opacity", 0.75)
        .attr("stroke", "#444").attr("stroke-width", 0.4)
    g.append("text")
        .attr("x", 14).attr("y", 10)
        .attr("font-size", "10px")
        .text(function(d) { return d })

    // two example circles drawn at their real size so the bubble sizes mean something
    var sizes = [20000, 100000]
    var sizeX = [522, 574]
    var sizeText = ["20k", "100k openings/yr"]
    for (var i = 0; i < sizes.length; i++) {
        svg.append("circle")
            .attr("cx", sizeX[i]).attr("cy", 17).attr("r", rOpenings(sizes[i]))
            .attr("fill", "none").attr("stroke", "#444")
        svg.append("text")
            .attr("x", sizeX[i] + rOpenings(sizes[i]) + 3).attr("y", 21)
            .attr("font-size", "10px")
            .text(sizeText[i])
    }
}
