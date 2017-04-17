// NOTE: use 'tr' as the prefix for all Traipse directives.
angular.module('traipse.filters', [])

// custom onload style directive that evalutes in $scope
.filter('trustHTML', function($sce) {
  return function(html) {
    return $sce.trustAsHtml(html);
  }
})

.filter('traipseIcon', function($sce) {
    return function(html) {
        // icons that may be found in html
        var icons = {
            mbu: "img/MBU_traipse_color.jpg"
        };

        var img_template = '<img src="%URL%" width="25" style="margin-right:5px;vertical-align:middle;"></img>';

        if(html && typeof html.match == 'function') {
          matches = html.match(/<tr-icon (\w+)>/);
          if(matches) {
            var icon_url = icons[matches[1]];
            if(icon_url) {
              return $sce.trustAsHtml(html.replace(/<tr-icon \w+>/, img_template.replace('%URL%', icon_url)));
            }
          }
        }

        // didn't get a proper match, so you're on your own...
        return $sce.trustAsHtml(html);
    }
});

;

