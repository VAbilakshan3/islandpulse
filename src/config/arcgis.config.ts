export const mappingKeys = [
  'island_id','island_name','atoll_name','report_category','observation_time','description','severity',
  'flood_depth','service_status','moderation_status','verification_status','expiry_time','creation_date',
] as const;
export type MappingKey = typeof mappingKeys[number];
export const integrationFields = {
  portalUrl:'Portal URL', surveyUrl:'Survey123 public URL', surveyId:'Survey123 item ID', surveyIslandField:'Survey123 island field',
  webMapId:'Web Map item ID', webMapUrl:'Web Map embed URL', dashboardId:'Dashboard item ID', dashboardUrl:'Dashboard embed URL',
  mobileDashboardUrl:'Mobile dashboard URL', experienceId:'Experience Builder item ID', experienceUrl:'Experience Builder URL',
  reportsUrl:'Approved reports layer URL', boundariesUrl:'Island boundary layer URL', cycloneUrl:'Cyclone track layer URL',
  warningsUrl:'Official warnings layer URL',
} as const;
export type IntegrationKey = keyof typeof integrationFields;
export type ArcGIS = Partial<Record<IntegrationKey,string>> & {
  mapping?: Partial<Record<MappingKey,string>>; disabled?: IntegrationKey[];
  refreshSeconds?: number; surveyValue?: 'id'|'name'; approvedValue?: string;
  cycloneSource?: 'studio'|'arcgis'; useWarningLayer?: boolean;
};
export const arcgisConfig: ArcGIS = {
  portalUrl:'https://www.arcgis.com',
  surveyId:'d41a82f53aa641ccbf59e0fa6449fecd',
  refreshSeconds:60,
  mapping:{},
};

