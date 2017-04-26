// NOTE: use 'tr' as the prefix for all Traipse directives.
angular.module('traipse.directives', [])

// custom onload style directive that evalutes in $scope
.directive('trLoad', ['$parse', function($parse) {
  return {
    restrict: 'A',
    link: function(scope,elem,attrs) {
      var fn = $parse(attrs.trLoad);
      elem.on('load', function(event) {
        scope.$apply(function() {
          fn(scope, {$event: event});
        });
      });
    }
  }
}])

;

