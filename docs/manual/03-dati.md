# The data of a school year

The **Data** tab holds everything the timetable is made from. On the left are its sections: **Summary**, **Sites**, **Teachers**, **Classes**, **Subjects and hours**, **Rules**, **Spaces and travel**. Every change is saved at once in the institute's file.

![The summary of the data](img/dati.png)

The **Summary** counts sites, teachers, classes, periods and rules, and at the top it points out what does not add up. In a year that is still empty it shows **Where to start**: sites, teachers, classes and subjects, in this order.

## Sites

**New site**: name, town, school level (infanzia, primaria, secondaria) and the **bell schedule**, that is the lesson periods with their start and end times and the days they are on.

![A site with its bell schedule](img/dati-plesso.png)

- To go faster, write the start time, how many periods a day and how many minutes a period lasts, then press **Fill in**: the periods fill in by themselves, Monday to Friday (or Saturday too).
- Afternoon periods (full time, extended time) are added below with **Add a period**, ticking only the days they are on.
- Different sites can have different periods (the primary school starting at 8:15, the secondary at 8:00): Campanella compares them by time, not by period number.

A site that still has classes cannot be deleted.

## Teachers

The list of teachers with their **assigned periods** (those coming from the classes' subjects) against their **hours of service** (for example 18 for a full chair). When they differ, the number is orange and the Summary says so: it is a warning, it does not stop you from generating the timetable.

- **New teacher**: full name, hours of service (optional) and a note (for example "completes at IC Borgonuovo"). Notes are for whoever reads them; rules are what changes the timetable.
- **Paste list**: one teacher per line, with the hours after a semicolon or a tab. It can be copied straight from a spreadsheet with two columns (name, hours).
- The button with the arrows **replaces** a teacher during the year: see [During the year](07-durante-l-anno.md).

Deleting a teacher leaves their subjects without a teacher and deletes their rules.

## Classes

**New class**: name (1A, 2B…), site and **school periods**. Usually a class has every period of its site; for a class with fewer periods (for example without the extended-time afternoons) choose **Some periods only** and untick the ones it does not have.

A new class can **copy the subjects** of another class, with the same teachers: then you change only what is needed. The **Periods** column compares lesson periods with school periods: they must be equal.

## Subjects and hours

Choose the class and add its subjects. For each one:

- **Subject** and **teachers** (one or more);
- **Lessons**: how the weekly periods are split. "2+1+1" means one lesson of two periods in a row and two lessons of one period: 4 periods a week;
- **Classes**: several classes of the same site have the lesson together (open classes, religion and its alternative);
- **Kind**: a class lesson, or **alongside the class** (support, enrichment): the teacher is in the class together with a colleague, and these periods do not count among those to fill;
- **Space**: a gym or a lab used by one class at a time;
- **Lessons on different days**: if possible, one lesson a day of that subject.

![A subject with its lessons](img/dati-materia.png)

At the top is the class's count: lesson periods against school periods.

![The subjects of a class](img/dati-materie.png)

## Spaces and travel

- **Shared spaces**: gyms and labs. Two classes do not use them in the same period.
- **Travel between sites**: the minutes to go from one site to another. A teacher does not get lessons in two sites one after the other without the time to travel.

## Data to check

When something does not add up (a class with more or fewer lesson periods than school periods, a lesson longer than the day), the Summary shows it in red and drafts cannot be generated until it is fixed. Orange warnings (hours of service) do not block.
