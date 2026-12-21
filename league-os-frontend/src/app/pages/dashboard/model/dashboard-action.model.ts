import { User } from '../../../entities/user/model/user.types';

export interface DashboardLink {
    title: string;
    route: string;
    description: string;
    icon: string;
}

export interface DashboardAction extends DashboardLink {
    group: string;
    access: keyof DashboardAccess;
}

export interface DashboardAccess {
    common: boolean;
    league: boolean;
    tournamentExport: boolean;
    builder: boolean;
    matches: boolean;
    roster: boolean;
    admin: boolean;
    news: boolean;
    videos: boolean;
}

export interface DashboardMode {
    name: string;
    label: string;
    defaults: string[];
}

// Only link to registered routes. The route guards and the API still enforce permissions.
export const dashboardActions: DashboardAction[] = [
    {
        group: 'Турниры',
        access: 'league',
        route: '/dashboard/calendar',
        icon: 'calendar',
        title: 'Календарь матчей',
        description: 'Управление календарём, датами, площадками и переносами матчей',
    },
    {
        group: 'Турниры',
        access: 'tournamentExport',
        route: '/dashboard/tournament-export',
        icon: 'download',
        title: 'Экспорт турнира',
        description: 'Итоговый отчёт, составы и статистика в Excel',
    },
    {
        group: 'Турниры',
        access: 'builder',
        route: '/dashboard/tournaments/new',
        icon: 'trophy',
        title: 'Конструктор турниров',
        description: 'Создать турнир, настроить формат, этапы, группы и правила',
    },
    {
        group: 'Турниры',
        access: 'builder',
        route: '/dashboard/playoff-launch',
        icon: 'bracket',
        title: 'Запуск плей-офф',
        description: 'Выбрать участников, сформировать пары и опубликовать матчи',
    },
    {
        group: 'Матчи',
        access: 'matches',
        route: '/dashboard/match-service',
        icon: 'timer',
        title: 'Начать матч',
        description: 'Обслуживание матча, проверка составов, ведение и подписание протокола',
    },
    {
        group: 'Матчи',
        access: 'matches',
        route: '/dashboard/match-results',
        icon: 'score',
        title: 'Ввести результат',
        description: 'Ввод результата матча вручную, счёт и события игры',
    },
    {
        group: 'Команды и игроки',
        access: 'common',
        route: '/dashboard/my-teams',
        icon: 'users',
        title: 'Мои команды',
        description: 'Создать команду, изменить состав, логотип и права управления',
    },
    {
        group: 'Команды и игроки',
        access: 'league',
        route: '/dashboard/player-profiles',
        icon: 'profile',
        title: 'Профили игроков',
        description: 'Исправления ФИО, даты рождения и фотографий, реестр игроков',
    },
    {
        group: 'Команды и игроки',
        access: 'admin',
        route: '/dashboard/player-transfers',
        icon: 'transfer',
        title: 'История трансферов',
        description: 'Архив прежних переходов игроков',
    },
    {
        group: 'Заявки и протоколы',
        access: 'common',
        route: '/dashboard/tournament-applications',
        icon: 'clipboard',
        title: 'Заявки на турниры',
        description: 'Заявочный лист, отправка и решения организатора, переходы игроков',
    },
    {
        group: 'Заявки и протоколы',
        access: 'roster',
        route: '/dashboard/match-registrations',
        icon: 'list',
        title: 'Состав на матч',
        description: 'Оформление протокола на матч, выбор игроков и отправка заявки судье',
    },
    {
        group: 'Заявки и протоколы',
        access: 'admin',
        route: '/dashboard/editing-protocol',
        icon: 'edit',
        title: 'Изменить протокол',
        description: 'Редактирование подписанных протоколов',
    },
    {
        group: 'Сообщества',
        access: 'common',
        route: '/dashboard/communities',
        icon: 'network',
        title: 'Мои сообщества',
        description: 'Участники, права доступа и турниры сообщества',
    },
    {
        group: 'Медиа',
        access: 'news',
        route: '/dashboard/new-news',
        icon: 'edit',
        title: 'Написать новость',
        description: 'Создание, редактирование и публикация новостей сайта',
    },
    {
        group: 'Медиа',
        access: 'videos',
        route: '/dashboard/videos',
        icon: 'video',
        title: 'Видео лиги',
        description: 'Обложки и ролики ВК на главной странице',
    },
    {
        group: 'Управление сайтом',
        access: 'admin',
        route: '/dashboard/site-appearance',
        icon: 'settings',
        title: 'Оформление сайта',
        description: 'Новогоднее оформление для всех посетителей',
    },
    {
        group: 'На сайте лиги',
        access: 'common',
        route: '/matches',
        icon: 'calendar',
        title: 'Расписание матчей',
        description: 'Календарь игр и результаты турнира',
    },
    {
        group: 'На сайте лиги',
        access: 'common',
        route: '/statistics',
        icon: 'list',
        title: 'Турнирная таблица',
        description: 'Положение команд в группах',
    },
    {
        group: 'На сайте лиги',
        access: 'common',
        route: '/team',
        icon: 'users',
        title: 'Команды лиги',
        description: 'Клубы действующего турнира',
    },
    {
        group: 'На сайте лиги',
        access: 'common',
        route: '/players',
        icon: 'profile',
        title: 'Игроки лиги',
        description: 'Статистика футболистов',
    },
];

export function dashboardModes(user: User): DashboardMode[] {
    const modes: DashboardMode[] = [];
    const roles = user.roles;
    const superAdmin = roles.includes('super_admin');
    const owner = user.communities?.some((c) => c.role === 'owner');
    const league = owner || user.communities?.some((c) => c.role === 'admin');
    const teams = '/dashboard/my-teams';
    const applications = '/dashboard/tournament-applications';
    const service = '/dashboard/match-service';
    const results = '/dashboard/match-results';

    if (superAdmin || league || roles.includes('admin')) {
        modes.push({
            name: 'Лига',
            label: superAdmin
                ? 'Суперадминистратор'
                : owner
                  ? 'Владелец сообщества'
                  : league
                    ? 'Администратор лиги'
                    : 'Администратор',
            defaults:
                superAdmin || league
                    ? ['/dashboard/calendar', applications, service, '/dashboard/new-news']
                    : [
                          service,
                          results,
                          '/dashboard/editing-protocol',
                          '/dashboard/player-transfers',
                      ],
        });
    }
    if (roles.includes('referee')) {
        modes.push({
            name: 'Судья',
            label: 'Судья',
            defaults: [service, results, '/matches', '/statistics'],
        });
    }
    const managed = user.teamAccess?.filter((t) => t.role === 'manager' || t.role === 'owner');
    if (managed?.length) {
        modes.push({
            name: 'Команда',
            label: managed.some((t) => t.role === 'owner')
                ? 'Владелец команды'
                : 'Управляющий командой',
            defaults: ['/dashboard/match-registrations', teams, applications, '/matches'],
        });
    }
    const captain = roles.includes('captain');
    if (user.linkedPlayer || captain || roles.includes('player')) {
        modes.push({
            name: 'Игрок',
            label: captain ? 'Капитан' : 'Игрок',
            defaults: ['/matches', '/statistics', '/players', '/team'],
        });
    }
    if (!modes.length) {
        modes.push({
            name: 'Пользователь',
            label: 'Участник',
            defaults: [teams, applications, '/dashboard/communities', '/matches'],
        });
    }
    return modes;
}

export function normalizeSearch(value: string) {
    return value
        .toLowerCase()
        .replace(/ё/g, 'е')
        .replace(/[^\p{L}\p{N}]+/gu, ' ')
        .trim();
}

export function searchLinks<T extends DashboardLink>(links: T[], query: string): T[] {
    const words = normalizeSearch(query).split(' ');
    const matches = (text: string) => words.every((word) => text.includes(word));
    return links
        .filter((link) => matches(normalizeSearch(link.title + ' ' + link.description)))
        .sort(
            (a, b) =>
                Number(matches(normalizeSearch(b.title))) -
                Number(matches(normalizeSearch(a.title))),
        );
}
