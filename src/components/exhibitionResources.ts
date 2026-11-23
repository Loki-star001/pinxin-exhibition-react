import { catalog, halls, stopNumber } from './exhibitionContent';
import { exhibitionPhotos } from './exhibitionPhotos';

export type ResourceMedia =
  | { kind: 'image'; src: string; title: string }
  | { kind: 'video'; src: string; title: string; poster: string };

interface Resource {
  title: string;
  description: string;
  lines: readonly string[];
  media: readonly ResourceMedia[];
  mapId?: string;
}

function image(scene: keyof typeof exhibitionPhotos): ResourceMedia {
  return { kind: 'image', ...exhibitionPhotos[scene] };
}
const hallImage = image('hall');
const tourImage = image('tourism');
const govImage = image('government');
const courseImage = image('education');
const broadcastImage = image('broadcast');
const productImages = { editor: image('editor'), conversation: image('conversation'), studio: image('studio') };

const tourClip: ResourceMedia = { kind: 'video', src: '/exhibition/neutral/hall-tour.mp4', poster: hallImage.src, title: '展厅导览图文短片' };
const productClip: ResourceMedia = { kind: 'video', src: '/exhibition/neutral/product-overview.mp4', poster: productImages.editor.src, title: '创作与交互图文短片' };
const studioClip: ResourceMedia = { kind: 'video', src: '/exhibition/neutral/stage-overview.mp4', poster: productImages.studio.src, title: '直播演播图文短片' };
const serviceClip: ResourceMedia = { kind: 'video', src: '/exhibition/neutral/service-scenarios.mp4', poster: govImage.src, title: '接待与导览图文短片' };
const courseClip: ResourceMedia = { kind: 'video', src: '/exhibition/neutral/learning-scenarios.mp4', poster: courseImage.src, title: '教学与演播图文短片' };

export const caseMedia = {
  government: [govImage, serviceClip],
  tourism: [tourImage, hallImage, tourClip],
  education: [courseImage, courseClip],
  broadcast: [broadcastImage, studioClip, courseClip],
} satisfies Record<string, ResourceMedia[]>;

function hallMap(hall: typeof halls[number]): ResourceMedia {
  return { kind: 'image', src: '/maps/' + hall.id + '.svg', title: hall.title + '导览图' };
}

const productGuides = {
  editor: [productImages.editor, courseImage, productClip, courseClip],
  conversation: [productImages.conversation, tourImage, productClip, serviceClip],
  studio: [productImages.studio, broadcastImage, studioClip, courseClip],
} satisfies Record<string, ResourceMedia[]>;

export const resources: Resource[] = [
  {
    title: '场馆历史导读', description: '从馆史展区与企业历程廊了解场馆背景。',
    lines: ['博物馆一楼：从序厅进入馆史展区，再到历史展厅了解展陈脉络。', '品信展厅：在品牌展示区和企业历程廊了解品牌与发展历程。'],
    media: [hallImage, tourClip, serviceClip, ...halls.map(hallMap)],
  },
  ...halls.map(hall => ({
    title: hall.title + '导览图', description: '分区布局、点位编号与地点名称。', mapId: hall.id,
    lines: hall.stops.map((room, i) => stopNumber(i) + ' ' + room.title),
    media: [hallImage, tourClip, serviceClip, hallMap(hall)],
  })),
  {
    title: '产品介绍', description: '视频生成、数字人交互与直播产品概览。',
    lines: catalog.filter(entry => entry.section === 'products').map(entry => entry.title + '：' + entry.text),
    media: [productImages.editor, productImages.conversation, productImages.studio, productClip, studioClip],
  },
  {
    title: '行业应用案例', description: '政务、文旅、教育和演播的应用示例。',
    lines: catalog.filter(entry => entry.section === 'cases').map(entry => entry.title + '：' + entry.text),
    media: [govImage, tourImage, courseImage, broadcastImage, serviceClip, courseClip],
  },
  ...catalog.filter(entry => entry.section === 'products').map(entry => ({
    title: entry.title + '指南', description: entry.text, lines: entry.detailItems,
    media: productGuides[entry.preview],
  })),
  {
    title: '参观服务指引', description: '两处场馆的接待、咨询与休息点位。',
    lines: ['博物馆一楼：02 游客服务台、12 休息区。', '品信展厅：02 接待服务台、12 交流休息区。'],
    media: [tourImage, hallImage, serviceClip, tourClip],
  },
];

