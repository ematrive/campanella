# The data of a school year

The **Data** tab shows everything the timetable comes from. At the top there is the summary: sites, teachers, classes, weekly periods, lessons and rules.

![The data of the sample school](img/dati.png)

## Sites

Each site (*plesso*) has its **school level** and its **bell**: the open days and the periods of each day, with start and end times. Different sites can have different periods (the primary starting at 8:15, the secondary at 8:00): Campanella compares them by time, not by period number. Between sites in different towns the **travel time** of those who move counts too.

## Teachers

For each teacher: the weekly periods, the sites where they work and what they teach (subject, classes, periods).

## Classes and subjects

For each class: the site, the weekly periods and the subjects, each with its periods and teachers. A subject can be split into lessons of several periods in a row (for example a two-period lab). **Co-teaching** periods (special-needs support, two teachers in the nursery) are periods in which the teacher is with the class together with a colleague.

## Teachers' rules

What teachers need becomes **rules**, written in plain words, each with its weight:

| Weight | Meaning | If not respected |
|---|---|---|
| **Mandatory** | Must always be respected (a day of service in another school, a leave). | **blocking** warning |
| **Important** | To respect unless there is no other way. | **serious** warning |
| **Preference** | If possible. | **minor** warning |

The kinds of rule are: unavailable on a day or in a time window; days off; maximum and minimum periods a day; maximum idle periods a week; maximum periods in a row; maximum site changes in a day.

## Data to check

If something in the data does not add up (a class with more periods than its site offers, a teacher that does not exist), Campanella points it out at the top of the tab. Serious errors prevent generating drafts until they are fixed.
