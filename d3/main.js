// DS 330 Final Project - The Changing Job Market
// Mannat Sadana and Neel Modi
// loads the cleaned csv files, keeps track of what is selected, and tells each chart to redraw

var occupations = []     // one object per occupation
var occByCode = {}       // lookup from SOC code to the occupation object
var skillRows = {}       // code -> the 17 skill scores for that occupation
var groupSkills = []     // one row of average skill scores per major group
var similarJobs = {}     // code -> the 5 occupations with the closest skills

// what is selected right now. null means nothing
var selectedGroup = null
var selectedOcc = null

// filter settings from the controls at the top
var minWage = 0
var growthFilter = "all"
var eduFilter = 0

var eduNames = ["No formal credential", "High school", "Some college", "Postsecondary certificate",
                "Associate's", "Bachelor's", "Master's", "Doctoral or professional"]

// numbers from the "Total, all occupations" row of the BLS table
var allGrowth = 3.5
var allWage = 50980

// growth is diverging (shrinking vs growing) so it gets a two color scale with white at 0
// anything past 20% in either direction just gets the darkest color
var growthColor = d3.scaleLinear()
    .domain([-20, 0, 20])
    .range(["#b2182b", "#f7f7f7", "#2166ac"])
    .clamp(true)
// education is ordered, so one scale that goes dark to light
var eduColor = d3.scaleSequential(d3.interpolateViridis).domain([1, 8])
// skill scores go from 1 to 5
var skillColor = d3.scaleSequential(d3.interpolateBlues).domain([1, 5])

var dollars = d3.format("$,.0f")
var commas = d3.format(",")

// true if the occupation should be shown with the current filter settings
function passesFilter(d) {
    if (minWage > 0 && (isNaN(d.median_wage) || d.median_wage < minWage))
        return false
    if (growthFilter == "up" && d.change_pct <= 0)
        return false
    if (growthFilter == "down" && d.change_pct >= 0)
        return false
    if (eduFilter != 0 && d.edu_rank != eduFilter)
        return false
    return true
}

// the same tooltip div is shared by all three charts
function showTooltip(event, html) {
    d3.select("#tooltip")
        .style("display", "block")
        .style("left", (event.pageX + 12) + "px")
        .style("top", (event.pageY + 12) + "px")
        .html(html)
}

function hideTooltip() {
    d3.select("#tooltip").style("display", "none")
}

function occTooltip(d) {
    var wage = isNaN(d.median_wage) ? "not reported" : dollars(d.median_wage)
    var sign = d.change_pct > 0 ? "+" : ""
    return "<b>" + d.title + "</b><br>" + d.group +
        "<br>Median wage: " + wage +
        "<br>Projected growth: " + sign + d.change_pct + "%" +
        "<br>Openings per year: " + commas(d.openings) +
        "<br>Entry education: " + d.education
}

// picking an occupation also opens its group so every chart is looking at the same thing
function selectOcc(code) {
    selectedOcc = code
    selectedGroup = occByCode[code].group_code
    updateAll()
}

function updateAll() {
    drawTreemap()
    drawBubbles()
    drawHeatmap()
    drawPanel()
    var n = occupations.filter(passesFilter).length
    d3.select("#countText").text(n + " of " + occupations.length + " occupations shown")
}

// controls
document.getElementById("wageSlider").oninput = function() {
    minWage = +this.value
    d3.select("#wageValue").text(dollars(minWage))
    updateAll()
}
document.getElementById("growthSelect").oninput = function() {
    growthFilter = this.value
    updateAll()
}
document.getElementById("eduSelect").oninput = function() {
    eduFilter = +this.value
    updateAll()
}
document.getElementById("searchBox").onchange = function() {
    // only do something if what was typed is exactly one of the titles
    var typed = this.value.toLowerCase()
    for (var i = 0; i < occupations.length; i++) {
        if (occupations[i].title.toLowerCase() == typed) {
            selectOcc(occupations[i].code)
            break
        }
    }
}
document.getElementById("backButton").onclick = function() {
    selectedGroup = null
    selectedOcc = null
    updateAll()
}
document.getElementById("resetButton").onclick = function() {
    selectedGroup = null
    selectedOcc = null
    minWage = 0
    growthFilter = "all"
    eduFilter = 0
    sortSkill = null
    document.getElementById("wageSlider").value = 0
    d3.select("#wageValue").text("$0")
    document.getElementById("growthSelect").value = "all"
    document.getElementById("eduSelect").value = "0"
    document.getElementById("searchBox").value = ""
    updateAll()
}

// WebFiles blocks eval, and d3.csv uses new Function() inside, so read the
// file as text and build the row objects myself
function loadCsv(url) {
    return d3.text(url).then(function(text) {
        var rows = d3.csvParseRows(text)
        var header = rows[0]
        var out = []
        for (var i = 1; i < rows.length; i++) {
            var obj = {}
            for (var j = 0; j < header.length; j++)
                obj[header[j]] = rows[i][j]
            out.push(obj)
        }
        return out
    })
}

// load the four csv files, then draw everything
Promise.all([
    loadCsv("data/occupations.csv"),
    loadCsv("data/skills.csv"),
    loadCsv("data/group_skills.csv"),
    loadCsv("data/similar_jobs.csv")
]).then(function(files) {
    occupations = files[0]
    // the csv values all come in as text, so turn the number columns into numbers
    for (var i = 0; i < occupations.length; i++) {
        var d = occupations[i]
        d.emp_2025 = +d.emp_2025
        d.emp_2035 = +d.emp_2035
        d.change_jobs = +d.change_jobs
        d.change_pct = +d.change_pct
        d.openings = +d.openings
        // six occupations have no wage. parseFloat("") gives NaN which is what I check for later
        d.median_wage = parseFloat(d.median_wage)
        d.edu_rank = +d.edu_rank
        occByCode[d.code] = d
    }

    for (var i = 0; i < files[1].length; i++)
        skillRows[files[1][i].code] = files[1][i]

    groupSkills = files[2]

    // biggest occupation sets the top of the bubble size scale
    rOpenings.domain([0, d3.max(occupations, function(d) { return d.openings })])

    for (var i = 0; i < files[3].length; i++) {
        var s = files[3][i]
        if (similarJobs[s.code] == undefined)
            similarJobs[s.code] = []
        similarJobs[s.code].push(s.similar_code)
    }

    // fill in the search list and the education dropdown
    d3.select("#occList").selectAll("option")
        .data(occupations)
        .join("option")
        .attr("value", function(d) { return d.title })
    d3.select("#eduSelect").selectAll(".eduOption")
        .data(eduNames)
        .join("option")
        .attr("class", "eduOption")
        .attr("value", function(d, i) { return i + 1 })
        .text(function(d) { return d })

    console.log("loaded " + occupations.length + " occupations")

    drawGrowthLegend()
    drawEduLegend()
    updateAll()
})
