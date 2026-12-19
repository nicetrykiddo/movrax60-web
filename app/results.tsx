import type { Content } from './admin/model';
export function getEditions(records: Content) {
  const star = records.spotlight;
  const featured = records.featured.slice(0, 2);
  const number = (n: number) => n.toLocaleString('en-GB');
  return [
    {
      name: star.title,
      metric: '#' + star.place + ' overall',
      line:
        star.solved +
        ' / ' +
        star.challenges +
        ' solved · ' +
        number(star.points) +
        ' points',
      date: star.organizer + ' · ' + star.edition,
      source: star.source,
      report: star.report,
    },
    ...featured.map((f) => {
      const e = records.events.find((event) => event.source === f.event)!;
      return {
        name: f.title,
        metric:
          f.metric === 'points'
            ? number(e.points) + ' points'
            : '#' + e.place + ' of ' + number(f.field!) + ' teams',
        line:
          f.metric === 'points' ? 'Team score' : number(e.points) + ' points',
        date: f.date,
        source: e.source,
        report: '',
      };
    }),
  ];
}
