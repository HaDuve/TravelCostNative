import { CHART_SPACING } from "./chartConstants";

/** Pin Highcharts to avoid CDN drift breaking the WebView template. */
const HIGHCHARTS_VERSION = "12.5.0";
/** jsDelivr serves npm packages reliably; code.highcharts.com can return 403 for some clients. */
const HIGHCHARTS_CDN_BASE = `https://cdn.jsdelivr.net/npm/highcharts@${HIGHCHARTS_VERSION}`;

export interface ChartData {
  x: string | number;
  y: number;
  color?: string;
  label?: string;
  [key: string]: unknown;
}

export interface ChartOptions {
  title?: string;
  subtitle?: string;
  xAxisTitle?: string;
  yAxisTitle?: string;
  type?: "line" | "bar" | "column" | "pie" | "area";
  colors?: string[];
  showLegend?: boolean;
  enableZoom?: boolean;
  dateFormat?: boolean;
  /** Text around every amount, in the app's own format (see getCurrencyAffixes) */
  amountPrefix?: string;
  amountSuffix?: string;
}

export const generateHTMLTemplate = (
  chartId: string,
  options: ChartOptions = {}
): string => {
  const xAxisType = options.dateFormat ? "'datetime'" : "'category'";
  const amountPrefix = JSON.stringify(options.amountPrefix ?? "");
  const amountSuffix = JSON.stringify(options.amountSuffix ?? "");
  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
        <meta charset="utf-8">
        <script src="${HIGHCHARTS_CDN_BASE}/highcharts.js"></script>
        <script src="${HIGHCHARTS_CDN_BASE}/modules/exporting.js"></script>
        <style>
          * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
          }
          html, body {
            width: 100%;
            height: 100%;
            overflow: hidden;
            background: transparent;
          }
          #${chartId} {
            width: 100%;
            height: 100%;
            background: transparent;
          }
          .highcharts-container {
            position: relative !important;
          }
          .highcharts-credits {
            display: none !important;
          }
          /* Make all Highcharts text elements non-selectable */
          .highcharts-container * {
            -webkit-user-select: none;
            user-select: none;
          }
        </style>
      </head>
      <body>
        <div id="${chartId}"></div>
        <script>
          let chart;

          const defaultOptions = {
            chart: {
              renderTo: '${chartId}',
              type: '${options.type || "line"}',
              backgroundColor: 'transparent',
              animation: {
                duration: 1000
              },
              style: {
                fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif'
              },
              spacingLeft: ${options.type === "pie" ? CHART_SPACING.PIE.LEFT : CHART_SPACING.BAR.LEFT},
              spacingRight: ${options.type === "pie" ? CHART_SPACING.PIE.RIGHT : CHART_SPACING.BAR.RIGHT},
              spacingTop: ${options.type === "pie" ? CHART_SPACING.PIE.TOP : CHART_SPACING.BAR.TOP},
              spacingBottom: ${options.type === "pie" ? CHART_SPACING.PIE.BOTTOM : CHART_SPACING.BAR.BOTTOM}
            },
            title: {
              text: '${options.title || ""}',
              style: {
                fontSize: '16px',
                fontWeight: 'bold'
              }
            },
            subtitle: {
              text: '${options.subtitle || ""}'
            },
            credits: {
              enabled: false
            },
            exporting: {
              enabled: false
            },
            legend: {
              enabled: ${options.showLegend || false}
            },
            tooltip: {
              enabled: false,
              animation: true,
              borderRadius: 8,
              shadow: true
            },
            xAxis: {
              title: {
                text: '${options.xAxisTitle || ""}'
              },
              type: ${xAxisType},
              minPadding: 0.1,
              maxPadding: 0.1
            },
            yAxis: {
              title: {
                text: '${options.yAxisTitle || ""}'
              },
              labels: {
                formatter: function() {
                  return ${amountPrefix} + this.value + ${amountSuffix};
                }
              }
            },
            plotOptions: {
              series: {
                animation: {
                  duration: 1000
                },
              },
              pie: {
                size: '90%',
                center: ['50%', '50%'],
                dataLabels: {
                  enabled: false,
                  useHTML: true
                }
              },
              column: {
                pointWidth: 25,
                borderRadius: 4,
                groupPadding: 0.1,
                pointPadding: 0.1,
                dataLabels: {
                  enabled: false,
                  style: {
                    fontSize: '12px',
                    fontWeight: 'normal',
                    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
                    textOutline: '1px contrast'
                  },
                  formatter: function() {
                    return ${amountPrefix} + this.y.toFixed(2) + ${amountSuffix};
                  }
                }
              }
            },
            series: []
          };

          function initChart(data, customOptions = {}) {
            const mergedOptions = {
              ...defaultOptions,
              ...customOptions,
              series: data
            };

            if (chart) {
              chart.destroy();
            }

            if (typeof Highcharts === 'undefined' || !Highcharts.chart) {
              return;
            }

            chart = Highcharts.chart(mergedOptions);

            if (window.ReactNativeWebView) {
              window.ReactNativeWebView.postMessage(JSON.stringify({
                type: 'chartReady'
              }));
            }
          }

          function updateChart(newData) {
            if (chart && newData) {
              if (Array.isArray(newData)) {
                newData.forEach((seriesData, index) => {
                  if (chart.series[index]) {
                    chart.series[index].setData(seriesData.data, false);
                  } else {
                    chart.addSeries(seriesData, false);
                  }
                });
                chart.redraw();
              }
            }
          }

          window.initChart = initChart;
          window.updateChart = updateChart;

          initChart([]);
        </script>
      </body>
    </html>
  `;
};

const toColumnPoint = (
  item: ChartData,
  color?: string
): { x: string | number; y: number; color?: string; label?: string } => {
  const point: {
    x: string | number;
    y: number;
    color?: string;
    label?: string;
  } = {
    x: item.x,
    y: item.y,
    color: color ?? item.color,
  };

  if (item.label != null) {
    point.label = item.label;
  }

  return point;
};

/** Generic formatter; not used by production callers today. Overview column charts use createBarChartData. */
export const formatDataForHighcharts = (
  data: ChartData[],
  options: ChartOptions = {}
): unknown[] => {
  if (!data || data.length === 0) {
    return [];
  }

  if (options.type === "pie") {
    return [
      {
        name: "Data",
        colorByPoint: true,
        data: data.map((item) => ({
          name: item.label || item.x,
          y: item.y,
          color: item.color,
        })),
      },
    ];
  }

  return [
    {
      name: "Series 1",
      data: data.map((item) =>
        toColumnPoint(
          {
            x: options.dateFormat ? new Date(item.x).getTime() : item.x,
            y: item.y,
            color: item.color,
            label: item.label,
          },
          item.color
        )
      ),
      color: options.colors?.[0],
    },
  ];
};

/** Overview expense column chart path (ExpenseChart). Prefer this over formatDataForHighcharts for column data. */
export const createBarChartData = (
  data: ChartData[],
  colors?: { primary: string; error: string; budget: string }
): unknown[] => {
  const series = [];

  series.push({
    name: "Expenses",
    type: "column",
    data: data.map((item) =>
      toColumnPoint(item, item.color || colors?.primary)
    ),
    animation: {
      duration: 1000,
    },
  });

  return series;
};

export const createPieChartData = (data: ChartData[]): unknown[] => {
  return [
    {
      name: "Categories",
      colorByPoint: true,
      data: data.map((item) => {
        const label = item.label || String(item.x);
        const parts = label.split(" ");
        const categoryName = parts[0];
        const currencyValue = parts.slice(1).join(" ");

        return {
          name: `${categoryName}<br/><span style="white-space: nowrap;">${currencyValue}</span>`,
          y: item.y,
          color: item.color,
        };
      }),
    },
  ];
};
