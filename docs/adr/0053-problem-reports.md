# ADR 0053: Problem Reports Go to the Site

Status: Accepted. Sits beside [ADR 0040](0040-anonymous-usage-statistics.md), whose usage
reports stay anonymous and apart.

## Context

A user with a problem had a contact form, Discord and GitHub, and had to collect
versions, board details and the configuration by hand. Most reports came without
them, and asking back cost days.

## Decision

**The configurator and the SimHub plugin each have a "Report a problem" form**
(the configurator at the bottom of its left rail, the plugin on its Status tab and
from About). It sends one `POST https://www.pitrig.com/api/report`: a reason, an
optional game, what happened, optional steps and contact, and what the user leaves
ticked: the app and computer, the board and its connection, the open
configuration's three documents, the last 50 errors and warnings, and, off by
default, a JPEG of the configurator window taken before the form opens. "Show what
is sent" shows the exact body. The form also points to Discord, GitHub issues and
the privacy page.

**The site stores each report in Neon and mails it to the developer**; a report is
stored even when the letter fails and is deleted after 12 months. It takes 5
reports an hour from one network and 30 in all, 1 MB each, and keeps the country
from Vercel's header, never the IP address.

**A report carries no install number and no usage data**, and the apps replace the
home folder with `~` in every path and error text. The error list lives in memory
only and is never written to disk.

**Only official builds send**, or any build when `PITRIG_REPORT_URL` names a
receiver; any other build says so and offers "Copy report". The answer is a report
number `R-XXXXX` the user can quote; a failure keeps the text and offers the copy.

## Consequences

Reports arrive with what is needed to act on them, and the number ties a later
message on Discord or GitHub to its report. The site holds user text, a contact
and configurations, so its privacy page names them and the 12-month limit. The
`report.` interface texts are shared by both apps through the `ui_strings`
generator.
