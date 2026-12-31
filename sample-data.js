// Made-up data for the design preview. Times are minutes after midnight.
const at = (h, m = 0) => h * 60 + m;
const SAMPLE = {
  date: "2027-01-12",
  schoolDay: true,
  screen: { sleep: [at(23), at(5, 30)], away: [at(8), at(15)], night: at(20) },
  today: [
    { title: "School", start: at(8, 20), end: at(15, 45), notes: [{ icon: "science", text: "Chem quiz in 3rd period" }] },
    { title: "Robotics", start: at(16), end: at(17, 30), notes: [{ icon: "backpack", text: "Bring laptop and safety glasses" }] },
    { title: "Debate prep", start: at(18), end: at(19), notes: [{ icon: "location_on", text: "Library, room 204" }] },
    { title: "Study group", start: at(20, 30), end: at(21, 30), notes: [] },
  ],
  tomorrow: [
    { title: "School", start: at(8, 20), end: at(15, 45), notes: [] },
    { title: "Tennis practice", start: at(16, 15), end: at(17, 45), notes: [{ icon: "backpack", text: "Bring racket and water" }] },
    { title: "Winter concert", start: at(19), end: at(20, 30), notes: [{ icon: "checkroom", text: "Wear all black, arrive by 6:15" }] },
  ],
  due: [
    { title: "Chemistry: Lab report", day: "Tomorrow" },
    { title: "World History: Essay draft", day: "Tomorrow" },
    { title: "Spanish: Vocab set 6", day: "Thu" },
    { title: "English: Annotated bibliography", day: "Fri" },
    { title: "Algebra: Problem set", day: "Mon" },
  ],
  mail: [
    { icon: "event_repeat", who: "Coach Rivera", text: "Saturday’s match moved to 10 AM" },
    { icon: "reply", who: "Debate club", text: "Reply by Thursday if you can go to regionals" },
    { icon: "edit_document", who: "Ms. Patel", text: "Field trip form is due Friday" },
    { icon: "payments", who: "Yearbook", text: "Orders close on Friday" },
  ],
  weather: {
    temps: [43,42,42,41,41,40,40,41,43,47,51,55,58,60,62,62,61,58,54,51,49,47,46,44],
    high: 62, low: 40, rain: 10, sunrise: at(7, 28), sunset: at(17, 52),
    tomorrow: { temps: [43,42,41,41,40,39,39,41,44,49,53,57,60,62,63,63,62,59,55,52,50,48,47,45], high: 63, low: 39, rain: 20 },
    tip: "Wear a jacket this morning",
    tipLater: "Dry all evening",
  },
  quote: { text: "Your time is limited, so don’t waste it living someone else’s life.", who: "Steve Jobs, Apple" },
};
